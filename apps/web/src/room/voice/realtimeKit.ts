import type RealtimeKitClient from "@cloudflare/realtimekit";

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
  /** Someone's voice is the loudest right now. */
  speaking: (personId: string) => void;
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
  meeting.participants.on("activeSpeaker", ({ peerId }) => {
    const id =
      peerId === meeting.self.id
        ? meeting.self.customParticipantId
        : meeting.participants.joined.get(peerId)?.customParticipantId;
    if (id) events.speaking(id);
  });
  // The SDK reports every failed play(), including AbortError when a newly added track restarts
  // its audio element; only NotAllowedError means the browser is waiting for a tap.
  meeting.self.on("autoplayError", (error) => {
    if (error.name === "NotAllowedError") events.needsTap();
  });
  meeting.self.on("roomLeft", () => {
    if (!leaving) events.ended();
  });

  await meeting.join();
  update();
  // Local dev only: the call, for checking its state from the browser console.
  if (import.meta.env.DEV) Object.assign(window, { playdenVoice: meeting });

  return {
    setMuted: (muted) => (muted ? meeting.self.disableAudio() : meeting.self.enableAudio()),
    // Typed as a Promise, but the SDK can return undefined; async keeps callers' .catch safe.
    resumeAudio: async () => {
      await meeting.self.playAudio();
    },
    leave: async () => {
      leaving = true;
      await meeting.leave();
    },
  };
}
