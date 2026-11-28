import type { Card, ModifierKind } from "../types";

/** Test cards. Ids only need to be unique within one test's deck. */
let next = 0;
export const n = (value: number): Card => ({ id: `t-n${value}-${next++}`, kind: "number", value });
export const mod = (modifier: ModifierKind): Card => ({
  id: `t-m${modifier}-${next++}`,
  kind: "modifier",
  modifier,
});
export const freeze = (): Card => ({ id: `t-freeze-${next++}`, kind: "action", action: "freeze" });
export const flip3 = (): Card => ({ id: `t-flip3-${next++}`, kind: "action", action: "flipThree" });
export const chance = (): Card => ({
  id: `t-sc-${next++}`,
  kind: "action",
  action: "secondChance",
});
