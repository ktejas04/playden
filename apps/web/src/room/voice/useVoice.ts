import type { ClientMessage, VoiceAnswer } from "@playden/protocol";
import { toast } from "@playden/ui/components/sonner";
import { useCallback, useEffect, useRef, useState } from "react";
import { type VoiceConnection, type VoicePerson, connectVoice, preloadVoice } from "./realtimeKit";

/** How long someone shows as speaking after the call last named them the loudest. */
const SPEAKING_HOLD_MS = 1_500;
/** No answer to Join voice by then (connection dropped, or asked again too soon): give up. */
const ANSWER_TIMEOUT_MS = 10_000;

export type VoicePhase = "off" | "joining" | "on";

export interface Voice {
  phase: VoicePhase;
  /** False while this person sits out of the call (seated in a no-voice game, D72). */
  available: boolean;
  /** Everyone in the room's call, this device included. */
  people: VoicePerson[];
  speakingId: string | null;
  muted: boolean;
  /** Others' audio is blocked until a tap (iPhone). */
  needsTap: boolean;
  /** Back into the call after Leave voice (or a failed join). */
  join: () => void;
  /** Out of the call until Join voice; entering a room or a game ending won't rejoin. */
  leave: () => void;
  toggleMute: () => void;
  resumeAudio: () => void;
  /** The room's answer to `voice.join`; the room screen passes it on from its socket. */
  answer: (answer: VoiceAnswer) => void;
}

/**
 * The room's voice call for this device (D70, D72): joined automatically and muted while the
 * room is live and `available`, until Leave voice. The room hands out the token; RealtimeKit
 * carries the audio (realtimeKit.ts).
 */
export function useVoice(
  send: (message: ClientMessage) => void,
  /** In the room and not sitting out a game; false ends the call. */
  available: boolean,
  /** The room socket is connected, so a join can be asked for; a drop doesn't end the call. */
  live: boolean,
): Voice {
  const [phase, setPhase] = useState<VoicePhase>("off");
  /** Left on purpose, or a join failed: stays out until Join voice, so nothing retries in a loop. */
  const [optedOut, setOptedOut] = useState(false);
  const [people, setPeople] = useState<VoicePerson[]>([]);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [needsTap, setNeedsTap] = useState(false);
  const connection = useRef<VoiceConnection | null>(null);
  const phaseRef = useRef<VoicePhase>("off");
  const speakingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const answerTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const moveTo = useCallback((next: VoicePhase) => {
    phaseRef.current = next;
    setPhase(next);
    if (next === "off") {
      setPeople([]);
      setSpeakingId(null);
      setNeedsTap(false);
    }
  }, []);

  /** Gives up on the call until Join voice, with a reason. */
  const fail = useCallback(
    (message: string) => {
      moveTo("off");
      setOptedOut(true);
      toast.error(message);
    },
    [moveTo],
  );

  const connect = useCallback(() => {
    if (phaseRef.current !== "off") return;
    moveTo("joining");
    preloadVoice();
    send({ type: "voice.join" });
    answerTimer.current = setTimeout(() => {
      if (phaseRef.current === "joining") fail("Voice didn't answer. Try again in a moment.");
    }, ANSWER_TIMEOUT_MS);
  }, [send, moveTo, fail]);

  const disconnect = useCallback(() => {
    const current = connection.current;
    connection.current = null;
    clearTimeout(answerTimer.current);
    moveTo("off");
    void current?.leave().catch(() => undefined);
  }, [moveTo]);

  // In the call whenever it's allowed and not left on purpose; out of it otherwise.
  useEffect(() => {
    if (!available || optedOut) disconnect();
    else if (live) connect();
  }, [available, optedOut, live, connect, disconnect]);

  const join = useCallback(() => setOptedOut(false), []);
  const leave = useCallback(() => setOptedOut(true), []);

  const answer = useCallback(
    (reply: VoiceAnswer) => {
      if (phaseRef.current !== "joining") return;
      clearTimeout(answerTimer.current);
      if (reply.type === "voice.failed") {
        fail(reply.reason);
        return;
      }
      connectVoice(reply.token, {
        people: setPeople,
        speaking: (personId) => {
          setSpeakingId(personId);
          clearTimeout(speakingTimer.current);
          speakingTimer.current = setTimeout(() => setSpeakingId(null), SPEAKING_HOLD_MS);
        },
        needsTap: () => setNeedsTap(true),
        ended: () => {
          connection.current = null;
          fail("You were disconnected from voice. Tap Join voice to reconnect.");
        },
      }).then(
        (opened) => {
          // Left (or left the room) while it was connecting.
          if (phaseRef.current !== "joining") {
            void opened.leave().catch(() => undefined);
            return;
          }
          connection.current = opened;
          moveTo("on");
        },
        (error: unknown) => {
          console.error("Voice failed to connect", error);
          fail("Couldn't join voice. Try again in a moment.");
        },
      );
    },
    [moveTo, fail],
  );

  const toggleMute = useCallback(() => {
    const me = people[0];
    if (!connection.current || !me) return;
    // A tap lets the browser play the call's audio (autoplay), even if it never said it blocked it.
    void connection.current.resumeAudio().catch(() => undefined);
    setNeedsTap(false);
    // The first unmute is when the browser asks for the microphone.
    void connection.current.setMuted(!me.muted).catch(() => {
      toast.error("Couldn't turn on the microphone. Check it's allowed for this site.");
    });
  }, [people]);

  const resumeAudio = useCallback(() => {
    setNeedsTap(false);
    void connection.current?.resumeAudio().catch(() => setNeedsTap(true));
  }, []);

  // Leaving the room screen ends the call.
  useEffect(
    () => () => {
      clearTimeout(speakingTimer.current);
      clearTimeout(answerTimer.current);
      void connection.current?.leave().catch(() => undefined);
      connection.current = null;
    },
    [],
  );

  return {
    // About to join on its own (the room is still connecting): show it as joining, not off.
    phase: phase === "off" && available && !optedOut ? "joining" : phase,
    available,
    people,
    speakingId,
    muted: people[0]?.muted ?? true,
    needsTap,
    join,
    leave,
    toggleMute,
    resumeAudio,
    answer,
  };
}
