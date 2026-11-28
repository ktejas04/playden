# 040 — Flip 7 engine
Phase: 5 (Chat and quick games)
Depends on: 039
Touches: packages/games/bust-or-bank/* (created by `pnpm new-game bust-or-bank "Flip 7"`), apps/server/src/games.ts, apps/web/src/games.ts, apps/{server,web}/package.json
Spec: docs/games/bust-or-bank/bust-or-bank.md sections 4–13, 15, 17

## Steps
1. `pnpm new-game bust-or-bank "Flip 7"` (dev-only).
2. Tests first, one per edge case in spec section 17, plus every worked example in section 8, and the contract kit.
3. Deck, scoring, the deal, turns, actions (Freeze, Flip Three chains, Second Chance), round end, running out of cards, game end and tiebreaks.
4. Timers (F7), away players and host options (F12), leaving, round summary (F13), pacing (section 13).
5. `view` (everything but the deck order), `result`, `standings`, `recordSummary`.

## Done when
- [x] Every named test in spec section 17 passes
- [x] The contract kit passes with 3, 8 and 18 seats
- [x] pnpm typecheck, lint, test pass
