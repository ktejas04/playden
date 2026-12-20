import type RealtimeKitClient from "@cloudflare/realtimekit";
import {
  MUTE_TAIL_MS,
  SPEAKING_CHECK_MS,
  SPEAKING_LEVEL,
  audioLevel,
  speakingNow,
} from "./voiceRules";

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

/** `muting`: Mute was tapped and the mic is sending its last words; shown muted already. */
function peopleIn(meeting: Meeting, muting: boolean): VoicePerson[] {
  const self = {
    id: meeting.self.customParticipantId,
    muted: muting || !meeting.self.audioEnabled,
  };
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
function liveTracks(meeting: Meeting, muting: boolean): Map<string, MediaStreamTrack> {
  const tracks = new Map<string, MediaStreamTrack>();
  const self = meeting.self;
  if (!muting && self.audioEnabled && self.audioTrack)
    tracks.set(self.customParticipantId, self.audioTrack);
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
function watchSpeaking(
  meeting: Meeting,
  isMuting: () => boolean,
  onChange: (ids: ReadonlySet<string>) => void,
) {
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
    const tracks = liveTracks(meeting, isMuting());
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
 * Plays everyone else, one audio element each. A player stays attached through mutes and is
 * dropped only when its person leaves: the SDK's own playback detaches a track the moment its
 * mute signal arrives, cutting the last words still in the playout buffer (and replaying them at
 * the next unmute). Kept attached, the buffer plays out and the track then goes silent.
 */
function playOthers(meeting: Meeting, onBlocked: () => void) {
  const players = new Map<string, { track: MediaStreamTrack; element: HTMLAudioElement }>();

  const play = (element: HTMLAudioElement) =>
    element.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "NotAllowedError") onBlocked();
    });

  const drop = (id: string) => {
    const player = players.get(id);
    if (player) {
      player.element.pause();
      player.element.srcObject = null;
    }
    players.delete(id);
  };

  const sync = () => {
    const joined = new Map(meeting.participants.joined.toArray().map((p) => [p.id, p]));
    for (const id of [...players.keys()]) if (!joined.has(id)) drop(id);
    for (const [id, p] of joined) {
      const track = p.audioTrack as MediaStreamTrack | undefined;
      // A muted person may have no track; their player keeps the last one until they leave.
      if (!track || players.get(id)?.track === track) continue;
      drop(id);
      const element = new Audio();
      element.autoplay = true;
      element.srcObject = new MediaStream([track]);
      players.set(id, { track, element });
      void play(element);
    }
  };

  return {
    sync,
    resume: () => Promise.all([...players.values()].map((p) => play(p.element))),
    stop: () => {
      for (const id of [...players.keys()]) drop(id);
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
  });
  let leaving = false;
  let muteTimer: ReturnType<typeof setTimeout> | undefined;
  const others = playOthers(meeting, events.needsTap);

  const update = () => {
    others.sync();
    events.people(peopleIn(meeting, muteTimer !== undefined));
  };
  const cancelMute = () => {
    clearTimeout(muteTimer);
    muteTimer = undefined;
  };
  meeting.participants.joined.on("participantJoined", update);
  meeting.participants.joined.on("participantLeft", update);
  meeting.participants.joined.on("audioUpdate", update);
  meeting.self.on("audioUpdate", update);

  await meeting.join();
  update();
  const speaking = watchSpeaking(meeting, () => muteTimer !== undefined, events.speaking);
  meeting.self.on("roomLeft", () => {
    cancelMute();
    speaking.stop();
    others.stop();
    if (!leaving) events.ended();
  });
  // Local dev only: the call, for checking its state from the browser console.
  if (import.meta.env.DEV) Object.assign(window, { playdenVoice: meeting });

  return {
    setMuted: async (muted) => {
      if (!muted) {
        const wasMuting = muteTimer !== undefined;
        cancelMute();
        if (wasMuting) update();
        else await meeting.self.enableAudio();
        return;
      }
      if (muteTimer !== undefined || !meeting.self.audioEnabled) return;
      muteTimer = setTimeout(() => {
        muteTimer = undefined;
        void meeting.self.disableAudio().finally(update);
      }, MUTE_TAIL_MS);
      update();
    },
    resumeAudio: async () => {
      await Promise.all([others.resume(), speaking.resume()]);
    },
    leave: async () => {
      leaving = true;
      cancelMute();
      speaking.stop();
      others.stop();
      await meeting.leave();
    },
  };
}
