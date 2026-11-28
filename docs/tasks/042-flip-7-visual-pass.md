# 042 — Flip 7 visual pass, and games use the whole window
Phase: 5 (Chat and quick games)
Depends on: 041
Touches: packages/games/bust-or-bank/view/*, packages/games/bust-or-bank/{round,types,config}.ts, packages/games/bust-or-bank/tests/viewHelpers.test.ts, packages/engine/src/view.ts, packages/ui/src/lib/useFitHeight.ts (new), apps/web/src/room/GameStage.tsx, apps/web/src/room/GameScreen.tsx, apps/web/src/components/PlayerColors.tsx, docs/games/bust-or-bank/bust-or-bank.md, docs/PROJECT.md
Spec: docs/games/bust-or-bank/bust-or-bank.md section 14, F14, F15, F16; PROJECT.md D67

Owner's play test (2026-11-26, `gameplay/flip7/`): the rules work, the screens don't. The cards are too small to read, the table is an oval, the text is tiny, the turn ring is broken, and the end screen shows a squashed table under the scores.

## Platform (every game, D67)
1. The game panel fills the window height left under the room title block, which stays as Sketch Battle has it. `useFitHeight` in `packages/ui` gives a game the height it has left, for boards sized by height.
2. A game's screen that draws nothing (e.g. at game over) leaves no empty panel.
3. `GameViewProps.colorOf(id)` gives the platform's colour slot for a player, so a game's avatars match the room's (D34). Flip 7 coloured by seat order, so Esha was purple on the table and orange in the header.
4. The role badge ("Playing" / "Spectating") is hidden once the game is over, as the line above already says "Game over".

## Flip 7
1. **Table:** a true circle, sized by the smaller of the width and the height left. Dark walnut, not green: a brown felt with a lighter rim and an inner shadow.
2. **Seats:** avatar in the player's platform colour; one timer ring, drawn to the token's size, that drains (the broken ring was an SVG without a size and a second solid ring); a "You" chip instead of an underline; no D chip (the dealer only sets who goes first, and the round banner names them); no Flip 7 dots (the cards show it).
3. **Score (F14, changed):** banked total in large type, and this round's points beside it in a chip: amber while at risk, green with a tick once banked (stayed or frozen), red "Bust" on a bust. The total no longer includes points that can still be lost.
4. **Cards on the table:** every seat's cards in front of it, readable (about 26×36 px with the number), fanned toward the middle.
5. **One card shape** for numbers, modifiers and actions (modifiers were pills). Numbers are ivory with a numeral coloured from the card palette, not the player palette. Modifiers gold. Actions keep their colours and add a short label at larger sizes.
6. **Middle:** deck and discard as real-size piles with "Deck" and "Discard" labels, placed where card flights start and land (a flight was landing on the status text). The status in `text-2xl`, the last move in `text-base`.
7. **Hand panel (PC: right rail, full table height; phone: below the table):** the shown player's name and status, seven number slots (filled, then empty outlines: the Flip 7 progress), then modifiers and actions at the same card size, then three stats: **Banked · This round · Numbers x/7**.
8. **Hit / Stay:** Sketch Battle's sizes: `xl` buttons in a centred block about 28 rem wide on PC, full width on a phone. Stay without cards reads "Stay", disabled. On PC the buttons sit at the bottom of the hand panel, so the table never moves.
9. **Text:** nothing below 12 px; names `text-sm`, totals `text-lg`.
10. **Round summary:** the new card shape, larger cards.
11. **Game over:** Flip 7 draws nothing; the platform's results card is the whole end screen, as Sketch Battle.

## Round 2 (owner's play test, 2026-11-26, `gameplay/flip7/new*.png`)
12. Table: midnight-navy felt with a woven grain, a black leather rail, a gold pinstripe (research: navy or charcoal felt on a dark rail reads premium; light cards stand out on dark felt). Walnut read as muddy.
13. Every avatar centred on the rail ring; the plate always below. Seats size from their share of the ring, so 8–12 players stay clean (checked at 8, 10 and 12).
14. Cards show their number once; no corner copies, no watermark (D17).
15. The hand panel says where bonus and action cards go, keeps a row for them so card size never changes, and uses "Total score" / "This round" with "at risk", "safe", "lost".
16. Piles straight, with count badges; stayed shows ✓ and frozen ❄ in the chip, so an amber chip just means "still playing".
17. Away seats darken with an "away" tag instead of fading out.
18. Recordings and stills for PC and phone in `gameplay/flip7/v3 (2026-11-26)/`.

## Round 3 (owner, 2026-11-28)
19. Bonus labels the same text size as numbers; the PC hand is 4 or 7 a row, never a lone 7th slot.
20. Held cards: numbers and bonus cards stay; Second Chance stays until used; Freeze and Flip Three show only while their drawer picks a target.
21. Round chips only while a round is in play (no "✓ +0" between rounds).
22. Table: "Monte Carlo", emerald felt, turned mahogany rail, brass pinstripe (picked from ten felt-and-rail designs).

## Round 4 (owner, 2026-11-28): the reveal (F17)
23. A card drawn on a turn or in a Flip Three turns face up at full size in the middle, holds with a caption, then flies to where it ends up (fan, discard, or a Freeze's target). `REVEAL_MS` 2400, `FLIP_THREE_REVEAL_MS` 1600 (1400/1000 felt rushed); the card lifts as it turns and lands gently; the deal stays quick.
24. The next decision and its timer start after the reveal (the existing `actsFrom`); no added time. Buttons greyed with "Revealing the card…" until then.
25. A Freeze or Flip Three waits face up in the middle while its drawer picks, then flies to the target.
26. Bust (red ring, shake), Second Chance save (teal ring, to the discard), Flip 7 (gold ring, banner after). Fans, scores, counts and a bust's ✗ change when the card lands; the round summary waits for it.
27. Log entries say how a card arrived (`via`) and which card a Freeze, Flip Three or gift was, so the screens know where each card goes.
28. A card flies straight into its own place in the fan (kept empty while it's revealed), not onto the fan and then across; the caption comes with the card.

## Round 5 (owner, 2026-11-29): the end of a round and of the game (F18, D68)
29. The deciding round shows like any other: its last card revealed and landed, then a "Final round" summary with the winner (no countdown, as Sketch Battle), then the results (phase `final`; `FINAL_SUMMARY_SECONDS` 6).
30. Until a round's last card lands, the table shows the round as it ended (hands, chips, totals before banking); the summary opens 600 ms after it lands. No separate Flip 7 banner.
31. The middle's text waits while any card is in the air, so the deal no longer flickers it card by card.
32. Flip 7 goes live: `devOnly` dropped (D68); the room summary names the target score instead of a fixed 200.
33. Recording: `gameplay/flip7/v4 (2026-11-29)/round-end-and-final-to-results.gif`.

Not in this task: showing which numbers are used up (owner: later, if asked; F10 stands).

## Steps
1. Tests first for the changed helpers: circle placement, the round chip's tone.
2. Platform items 1–4.
3. Card face, seat token, table, hand panel, action bar, summary.
4. Spec and Decisions updates (F14, F15, F16, section 14, D67).

## Done when
- [ ] Owner has played it on a phone and a PC with test players
- [x] pnpm typecheck, lint, test pass
