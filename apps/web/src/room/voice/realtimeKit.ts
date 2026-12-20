import type RealtimeKitClient from "@cloudflare/realtimekit";
import { SPEAKING_CHECK_MS, SPEAKING_LEVEL, audioLevel, speakingNow } from "./voiceRules";

/**
 * The only file that talks to the RealtimeKit SDK (deep dive §6), so the transport can be
 * swapped for the raw SFU without touching screens. People are named by their PlayDen id,
 * which the server set as each participant's custom id.
 */

export interface VoicePerson {
  id: string;
  muted: boolean;
}

export interface VoiceEvents {
  /** Who is in the call (this device included) and who is muted. */
  people: (people: VoicePerson[]) => void;
  /** Who is talking right now (several at once is fine); sent whenever that changes. */
  speaking: (personIds: ReadonlySet<string>) => void;
  /** The browser blocked playing others' audio until the next tap (iPhone). */
  needsTap: () => void;
  /** The call ended without this device leaving (kicked, dropped for good). */
  ended: () => void;
}

export interface VoiceConnection {
  setMuted: (muted: boolean) => Promise<void>;
  /** Starts others' audio after a tap, once the browser blocked it. */
  resumeAudio: () => Promise<void>;
  leave: () => Promise<void>;
}

type Meeting = Awaited<ReturnType<typeof RealtimeKitClient.init>>;

/** Starts downloading the SDK, so it's ready by the time the room answers with a token. */
export function preloadVoice(): void {
  void import("@cloudflare/realtimekit");
}

function peopleIn(meeting: Meeting): VoicePerson[] {
  const self = { id: meeting.self.customParticipantId, muted: !meeting.self.audioEnabled };
  const others = meeting.participants.joined
    .toArray()
    .map((p) => ({ id: p.customParticipantId ?? "", muted: !p.audioEnabled }))
    .filter((p) => p.id !== "");
  return [self, ...others];
}

interface Meter {
  track: MediaStreamTrack;
  source: MediaStreamAudioSourceNode;
  analyser: AnalyserNode;
  samples: Float32Array<ArrayBuffer>;
}

/** Unmuted people's audio tracks, this device's mic included. */
function liveTracks(meeting: Meeting): Map<string, MediaStreamTrack> {
  const tracks = new Map<string, MediaStreamTrack>();
  const self = meeting.self;
  if (self.audioEnabled && self.audioTrack) tracks.set(self.customParticipantId, self.audioTrack);
  for (const p of meeting.participants.joined.toArray()) {
    if (p.customParticipantId && p.audioEnabled && p.audioTrack)
      tracks.set(p.customParticipantId, p.audioTrack);
  }
  return tracks;
}

/**
 * Lights whoever is talking, by measuring each unmuted person's loudness ourselves: the SDK's
 * activeSpeaker names only the loudest person, and only when that changes. The meters are never
 * connected to the speakers, so nothing plays twice.
 */
function watchSpeaking(meeting: Meeting, onChange: (ids: ReadonlySet<string>) => void) {
  const context = new AudioContext();
  const meters = new Map<string, Meter>();
  const lastLoud = new Map<string, number>();
  let speaking = new Set<string>();

  const drop = (id: string) => {
    meters.get(id)?.source.disconnect();
    meters.delete(id);
    lastLoud.delete(id);
  };

  const check = () => {
    // Starts once the page has had a tap (autoplay rules); reads silence until then.
    if (context.state === "suspended") void context.resume().catch(() => undefined);
    const tracks = liveTracks(meeting);
    for (const id of meters.keys()) if (meters.get(id)?.track !== tracks.get(id)) drop(id);
    const now = performance.now();
    for (const [id, track] of tracks) {
      let meter = meters.get(id);
      if (!meter) {
        const source = context.createMediaStreamSource(new MediaStream([track]));
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        meter = { track, source, analyser, samples: new Float32Array(analyser.fftSize) };
        meters.set(id, meter);
      }
      meter.analyser.getFloatTimeDomainData(meter.samples);
      if (audioLevel(meter.samples) >= SPEAKING_LEVEL) lastLoud.set(id, now);
    }
    const next = speakingNow(lastLoud, now);
    if (next.size !== speaking.size || [...next].some((id) => !speaking.has(id))) {
      speaking = next;
      onChange(next);
    }
  };

  const timer = setInterval(check, SPEAKING_CHECK_MS);
  return {
    resume: () => context.resume(),
    stop: () => {
      clearInterval(timer);
      for (const id of [...meters.keys()]) drop(id);
      void context.close().catch(() => undefined);
    },
  };
}

/**
 * Joins the room's call with a token from the server, muted and never with the camera: the
 * browser asks for the microphone only at the first unmute (D72).
 */
export async function connectVoice(token: string, events: VoiceEvents): Promise<VoiceConnection> {
  const { default: Client } = await import("@cloudflare/realtimekit");
  const meeting = await Client.init({
    authToken: token,
    // Plugging in earphones or earbuds mid-call moves the call's sound and mic to them.
    defaults: { audio: false, video: false, autoSwitchAudioDevice: true },
    // Without this the core SDK never plays other people's audio (its UI kit does that part);
    // it is also what makes self.playAudio() and autoplayError do anything.
    modules: { experimentalAudioPlayback: true },
  });
  let leaving = false;

  const update = () => events.people(peopleIn(meeting));
  meeting.participants.joined.on("participantJoined", update);
  meeting.participants.joined.on("participantLeft", update);
  meeting.participants.joined.on("audioUpdate", update);
  meeting.self.on("audioUpdate", update);
  // The SDK reports every failed play(), including AbortError when a newly added track restarts
  // its audio element; only NotAllowedError means the browser is waiting for a tap.
  meeting.self.on("autoplayError", (error) => {
    if (error.name === "NotAllowedError") events.needsTap();
  });

  await meeting.join();
  update();
  const speaking = watchSpeaking(meeting, events.speaking);
  meeting.self.on("roomLeft", () => {
    speaking.stop();
    if (!leaving) events.ended();
  });
  // Local dev only: the call, for checking its state from the browser console.
  if (import.meta.env.DEV) Object.assign(window, { playdenVoice: meeting });

  return {
    setMuted: (muted) => (muted ? meeting.self.disableAudio() : meeting.self.enableAudio()),
    // Typed as a Promise, but the SDK can return undefined; async keeps callers' .catch safe.
    resumeAudio: async () => {
      await Promise.all([meeting.self.playAudio(), speaking.resume()]);
    },
    leave: async () => {
      leaving = true;
      speaking.stop();
      await meeting.leave();
    },
  };
}
