import { Button } from "@playden/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@playden/ui/components/popover";
import { cn } from "@playden/ui/lib/utils";
import {
  HeadphoneOffIcon,
  HeadphonesIcon,
  MicIcon,
  MicOffIcon,
  PhoneOffIcon,
  Volume2Icon,
} from "lucide-react";
import { useState } from "react";
import type { Voice } from "./useVoice";

/**
 * The room's voice bar (D72): everyone is put in the call muted, so it's mute and Leave voice
 * once connected, and Join voice only after leaving (or a failed join).
 */
export function VoiceBar({ voice }: { voice: Voice }) {
  if (voice.phase !== "on") {
    return (
      <div className="flex flex-col gap-2">
        <Button
          variant={voice.phase === "joining" ? "outline" : "default"}
          size="lg"
          className="w-full"
          disabled={voice.phase === "joining" || !voice.available}
          onClick={voice.join}
        >
          <HeadphonesIcon className="size-5" />
          {voice.phase === "joining" ? "Joining voice…" : "Join voice"}
        </Button>
        {voice.phase === "off" && voice.offReason && (
          <p className="text-sm text-muted-foreground">{voice.offReason}</p>
        )}
      </div>
    );
  }
  const count = voice.people.length;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button
          variant={voice.muted ? "default" : "outline"}
          size="lg"
          className="flex-1"
          aria-pressed={!voice.muted}
          onClick={voice.toggleMute}
        >
          {voice.muted ? <MicOffIcon className="size-5" /> : <MicIcon className="size-5" />}
          {voice.muted ? "Unmute" : "Mute"}
        </Button>
        <Button variant="destructive" size="lg" onClick={voice.leave}>
          <PhoneOffIcon className="size-5" /> Leave voice
        </Button>
      </div>
      {voice.needsTap ? (
        <Button variant="secondary" size="lg" onClick={voice.resumeAudio}>
          <Volume2Icon className="size-5" /> Tap to hear voice
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">
          {count === 1 ? "Only you are in voice" : `${count} in voice`}
        </p>
      )}
    </div>
  );
}

/**
 * The game header's voice button: mute and unmute, start blocked audio, rejoin after Leave
 * voice, or a disabled mark while this game sits the player out (D72).
 */
export function VoiceButton({ voice }: { voice: Voice }) {
  if (!voice.available) return <VoiceOffNote />;
  if (voice.phase !== "on") {
    return (
      <Button
        variant={voice.phase === "joining" ? "outline" : "default"}
        size="icon"
        aria-label="Join voice"
        disabled={voice.phase === "joining"}
        onClick={voice.join}
      >
        <HeadphonesIcon className="size-5" />
      </Button>
    );
  }
  if (voice.needsTap) {
    return (
      <Button
        variant="secondary"
        size="icon"
        aria-label="Tap to hear voice"
        onClick={voice.resumeAudio}
      >
        <Volume2Icon className="size-5" />
      </Button>
    );
  }
  return (
    <Button
      variant={voice.muted ? "default" : "outline"}
      size="icon"
      aria-label={voice.muted ? "Unmute" : "Mute"}
      aria-pressed={!voice.muted}
      onClick={voice.toggleMute}
    >
      {voice.muted ? <MicOffIcon className="size-5" /> : <MicIcon className="size-5" />}
    </Button>
  );
}

/** A player row's voice mark: a mic when they're in the call, lit while they speak. */
export function VoiceMark({ voice, personId }: { voice: Voice; personId: string }) {
  const person = voice.people.find((p) => p.id === personId);
  if (!person) return null;
  const speaking = voice.speaking.has(personId) && !person.muted;
  const Icon = person.muted ? MicOffIcon : MicIcon;
  return (
    <span
      role="img"
      aria-label={person.muted ? "In voice, muted" : speaking ? "Speaking" : "In voice"}
      className={cn(
        "flex size-7 items-center justify-center rounded-full transition-colors",
        speaking ? "bg-success text-white" : "text-muted-foreground",
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

/** Why voice is off for a seated player (D72): on hover with a mouse, on tap on a phone. */
function VoiceOffNote() {
  const [open, setOpen] = useState(false);
  const hover = (next: boolean) => (event: React.PointerEvent) => {
    if (event.pointerType === "mouse") setOpen(next);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label="Voice is off during this game"
          className="text-muted-foreground"
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
        >
          <HeadphoneOffIcon className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-auto p-3 text-sm">
        Voice is off while you play.
      </PopoverContent>
    </Popover>
  );
}
