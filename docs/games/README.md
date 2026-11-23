# Game specs

One file per game, named by its id: `sketch-battle.md`, `codenames.md`, `secret-hitler.md`. A new game's spec goes in its own folder, `<id>/<id>.md`, beside any notes for it (Flip 7, id `bust-or-bank`, onwards).

Each spec covers: rules, setup, turn flow, scoring formulas with worked examples, edge cases (each becomes a test), settings for `config.ts`, UI flow for phone and PC, learn-controls tour steps, and the rules card.

A game is not built until its spec exists here. Create its folder with `pnpm new-game <id> "<Name>"` (see docs/PROJECT.md, Code practices).

| Game | Version | Spec |
| --- | --- | --- |
| Tap Race | Live warm-up game (D54) | [tap-race.md](tap-race.md) |
| Sketch Battle | v1 | [sketch-battle.md](sketch-battle.md) |
| Flip 7 (`bust-or-bank`) | v2, next (D62) | [bust-or-bank/bust-or-bank.md](bust-or-bank/bust-or-bank.md) |
| Trio | v2, after Flip 7 (D62) | To write |
| Codenames | v2 | To write |
| Secret Hitler | v2 | To write |
