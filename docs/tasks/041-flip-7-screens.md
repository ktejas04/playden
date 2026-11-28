# 041 — Flip 7 screens
Phase: 5 (Chat and quick games)
Depends on: 040
Touches: packages/games/bust-or-bank/view/*, packages/games/bust-or-bank/tests/* (view helpers), packages/games/bust-or-bank/rules.md
Spec: docs/games/bust-or-bank/bust-or-bank.md section 14

## Steps
1. Pure view helpers first, with tests: seat positions on the oval, which new cards to fly, labels.
2. The table: oval, tokens, middle piles, cards panel.
3. Turn panel, choosing a player, round summary, host's away card, spectator bar.
4. Card flights with `motion` (D65); everything else `tw-animate-css`; reduced motion.
5. Settings view (target score, turn seconds) and the rules card.

## Done when
- [ ] Owner has played it on a phone and a PC with test players
- [x] pnpm typecheck, lint, test pass
