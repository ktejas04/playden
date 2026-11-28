import type { GameSettingsProps } from "@playden/engine";
import { SettingsForm } from "@playden/ui/components/settings";
import type { SettingField } from "@playden/ui/lib/settingFields";
import {
  TARGET_SCORE_MAX,
  TARGET_SCORE_MIN,
  TARGET_SCORE_STEP,
  TURN_SECONDS_MAX,
  TURN_SECONDS_MIN,
  TURN_SECONDS_STEP,
} from "../config";
import type { BustOrBankConfig } from "../types";

export const BUST_OR_BANK_SETTINGS = [
  {
    key: "targetScore",
    label: "Points to win",
    hint: "The game ends after the round where someone reaches it",
    kind: "number",
    min: TARGET_SCORE_MIN,
    max: TARGET_SCORE_MAX,
    step: TARGET_SCORE_STEP,
    unit: "points",
  },
  {
    key: "turnSeconds",
    label: "Time per turn",
    hint: "When it runs out, the game plays a random move for you",
    kind: "number",
    min: TURN_SECONDS_MIN,
    max: TURN_SECONDS_MAX,
    step: TURN_SECONDS_STEP,
    unit: "s",
  },
] as const satisfies readonly SettingField[];

export function BustOrBankSettings(props: GameSettingsProps<BustOrBankConfig>) {
  return <SettingsForm fields={BUST_OR_BANK_SETTINGS} {...props} />;
}
