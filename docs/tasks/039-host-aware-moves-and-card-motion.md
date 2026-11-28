# 039 — Host-aware moves and card motion
Phase: 5 (Chat and quick games), platform part
Depends on: 017
Touches: packages/engine/src/{GameDefinition.ts, view.ts, index.ts, testing/contract.ts}, apps/server/src/room/{roomGame.ts, RoomTable.ts}, apps/server/tests/roomGame.test.ts, apps/web/src/room/{GameStage.tsx, GameScreen.tsx}, packages/ui/{package.json, src/lib/motion.ts}
Spec: docs/games/bust-or-bank/bust-or-bank.md F12, F15; docs/PROJECT.md D65

## Rules
- `validate` and `apply` get an optional fifth argument, `MoveContext` (`{ isHost: boolean }`), so a game can offer host-only moves (Flip 7's away options). The room passes it on every move. Games that ignore it are unchanged.
- The contract kit passes `{ isHost: true }` for the first seat and `false` for the rest.
- `GameViewProps` gains optional `isHost` and `onBan(playerId)`; `onBan` opens the platform's own ban confirmation (D59). Games that ignore them are unchanged.
- `motion` is added to `packages/ui` and re-exported from `@playden/ui/lib/motion`, for card movement only (D65).

## Steps
1. Tests first: a move reaches the game with `isHost` true for the host and false for anyone else; Tap Race and Sketch Battle tests pass unchanged.
2. Contract, room wiring, kit.
3. View props and the web stage.
4. `motion` in `packages/ui`.

## Done when
- [x] Tests above pass, and every existing test passes unchanged
- [x] pnpm typecheck, lint, test pass
