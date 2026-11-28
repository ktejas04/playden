# Phase 5 — Chat and quick games

## Goal

Room and game chat (D63), then the quick turn-based card games that need no voice (D62): Flip 7 first, then Trio. Each game ships dev-only, is play-tested with test players, then goes live by dropping `devOnly`.

## In scope

- Room chat and game chat (038).
- Flip 7, id `bust-or-bank` (spec: `docs/games/bust-or-bank/bust-or-bank.md`): platform additions it needs (039), engine (040), screens (041).
- Trio: spec first, tasks written when it starts.

## Out of scope

- Voice (v2, after game night).
- Bust-odds hints, a second deck (Flip 7 spec section 19).

## Tasks

| # | Title | Depends on |
| --- | --- | --- |
| 038 | Room chat and game chat | 017, 019, 019b |
| 039 | Host-aware moves and card motion (platform, for Flip 7) | 017 |
| 040 | Flip 7 engine | 039 |
| 041 | Flip 7 screens | 040 |

039–041 don't depend on 038; Flip 7 sets `roomChatDuringPlay` once 038 lands.

## Done when

- [ ] Flip 7 plays end to end with 3, 8 and 18 test players on phones and PCs
- [ ] Every edge case in the Flip 7 spec has its named test
- [ ] Tap Race and Sketch Battle play exactly as before
- [ ] pnpm typecheck, lint, test pass
