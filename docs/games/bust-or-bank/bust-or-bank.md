# Flip 7 — game spec

Id: `bust-or-bank` (display name **Flip 7**, F11) · Version: v2, next game (D62) · Not built yet · Players: 3–18, no teams · Voice: no · Last updated: 2026-11-23

A push-your-luck card game. Each round, players take cards one at a time, trying to bank as many points as they can without drawing a number they already have. The rules follow the official rulebook (The Op, ruleset 3.1, checked 2026-11-23). Where the rulebook says nothing, a rule marked **(ours)** fills the gap, and section 2 records it. Players see the name Flip 7 so they recognise it (D17); the id is our own, so a rename never touches stored records (F11). Card art, look and sounds are our own.

Sources: official rules PDF (https://cdn.svc.asmodee.net/production-asmodeeca/uploads/2025/12/FLIP_7-RULES.pdf); research notes in `gameplay/flip_7.md`, which also list how flip7cards.com breaks the official rules (we don't copy those).

## 1. Rules card (60 seconds)

> **Goal:** be the highest score when someone reaches **200**.
>
> **Your turn:** **Hit** (take a card) or **Stay** (bank your points and sit out the rest of the round).
>
> **Bust:** draw a number you already have and you score **0** this round.
>
> **Flip 7:** collect 7 different numbers and the round ends at once: you get **+15**.
>
> **Modifiers:** +2 to +10 add to your score. ×2 doubles your numbers (before the +s). They never bust you.
>
> **Actions:** **Freeze** a player (they bank and stop), make someone **Flip Three** cards, or keep a **Second Chance** that saves you from one bust.
>
> **End:** after the round where anyone reaches 200, the highest total wins.

## 2. Decisions

Game rule decisions live here (D57). Platform decisions stay in `docs/PROJECT.md`.

| # | Decision | Date |
| --- | --- | --- |
| F1 | Official rules (ruleset 3.1), not flip7cards.com's: ×2 doubles numbers only; Flip 7 ends the round; Freeze may target yourself; at most one Second Chance in front of a player; Freeze and Flip Three drawn during a Flip Three wait until the three are drawn | 2026-11-23 |
| F2 | Players 3–18, as the rulebook (3+, a second deck past 18). One deck, so no more than 18 seats | 2026-11-23 |
| F3 | **(ours)** The first dealer is picked from the game seed; the dealer passes to the next seat each round. The deal and every turn go in seat order starting with the player after the dealer, the dealer last (the rulebook says only "in turn order") | 2026-11-23 |
| F4 | **(ours)** A tie for the top score at game end: only the tied players play another round, repeated until one leads (as flip7cards.com; the rulebook doesn't cover it) | 2026-11-23 |
| F5 | **(ours)** A player Flip Three'd before the deal reaches them still gets their dealt card if they're still active (the rulebook's "three or four cards" after the deal); flip7cards.com offers Hit or Stay instead | 2026-11-23 |
| F6 | **(ours)** Deferred actions from a Flip Three resolve in the order they were drawn, as long as the player who drew them hasn't busted. Freezing yourself with the first doesn't cancel the second: you still choose its target among active players, and it's discarded if nobody is active. A Flip Three resolved this way runs completely, its own deferred actions included, before the next deferred action | 2026-11-23 |
| F7 | **(ours)** Turn timer (`TURN_SECONDS`, default 30; the rulebook has none). When it runs out the server acts for the player: **Stay** if they have a card, otherwise **Hit**; an action's target is **themselves**; a spare Second Chance goes to the next eligible player in seat order. Away players get `AWAY_TURN_SECONDS` | 2026-11-23 |
| F8 | **(ours)** A choice with only one possible answer is made for the player (an action when you're the only active player goes on you; a spare Second Chance with one eligible player goes to them) | 2026-11-23 |
| F9 | **(ours)** If the deck and the discard pile are both empty when a card must be drawn, the round ends at once and every active player banks as if they had stayed | 2026-11-23 |
| F10 | **(ours)** No card-counting help: players see how many cards are left in the deck and the discard pile, not which ones. Every card in front of a player is public, so nothing but the deck order is hidden | 2026-11-23 |
| F11 | Id `bust-or-bank`, display name **Flip 7** while D17 holds (private, free, unindexed). If PlayDen opens to strangers or takes money, the display name becomes **Bust or Bank**; the id and every record stay as they are (D64) | 2026-11-23 |

## 3. Terms

| Term | Meaning |
| --- | --- |
| Line | The cards face up in front of a player this round |
| Active | In the round: hasn't stayed, busted or been frozen |
| Stay | Leave the round and bank your line's points |
| Bust | Draw a number already in your line: out of the round, 0 points |
| Frozen | Hit by Freeze: banks their points and is out, as a Stay |
| Flip 7 | 7 different number cards in a line |
| Dealer | Deals this round; the turn order starts after them |
| Pending choice | The game waits for one player to pick a target or a Second Chance recipient |

## 4. The deck: 94 cards

| Type | Cards | Count |
| --- | --- | --- |
| Number | one **0**, one 1, two 2s, three 3s … twelve 12s (*n* copies of *n*) | **79** |
| Modifier | **+2, +4, +6, +8, +10, ×2**, one each | **6** |
| Action | **Freeze ×3, Flip Three ×3, Second Chance ×3** | **9** |
| Total | | **94** |

Every card has a stable id (`n12-7`, `m-x2`, `a-freeze-2`) so views and events can name it.

## 5. Setup

- Seats in setup order; no teams. Everyone not seated is a spectator (D46, D51).
- Shuffle the 94 cards with the game seed. The deck and discard pile carry over between rounds; the deck is never rebuilt.
- Pick the first dealer from the seed (F3). Every total starts at 0.

## 6. A round

### 6.1 The deal

1. Starting after the dealer, each active player in turn gets one card face up.
2. A number or modifier goes in their line.
3. An action card pauses the deal until it's resolved (section 7). Then the deal goes on.
4. A player who is no longer active when the deal reaches them (frozen, or busted by a Flip Three) is skipped. One who is still active gets their card even if they already have cards (F5).
5. A Flip 7 during the deal ends the round at once, even if some players weren't dealt.

After the deal some players may have no cards, and some may have three or four.

### 6.2 Turns

- Starting after the dealer, each active player in turn chooses **Hit** or **Stay**. One choice per turn, then the next active player. Stayed, busted and frozen players are skipped.
- **Stay** needs at least one card in the line (any card). A player with none must Hit.
- **Hit:** draw the top card:
  - **Number not in the line:** add it. If the line now has 7 different numbers: Flip 7 (section 8).
  - **Number already in the line:** with a Second Chance, discard the Second Chance and the duplicate and the player stays active; otherwise **bust**. The duplicate stays visible in the line, marked, until the round ends.
  - **Modifier:** add it. Never busts.
  - **Action:** resolve it (section 7).
- The turn passes on after the card and anything it set off are resolved.
- The last active player keeps taking turns alone until they stay, bust or Flip 7. There's no bonus for being last.

### 6.3 Round end

The round ends when **no player is active** or someone gets a **Flip 7**, or by F9.

1. Score every line (section 8). Busted lines score 0. Players still active when a Flip 7 ends the round bank their line.
2. Add round scores to totals.
3. Every card in a line, unused Second Chances included, goes to the discard pile. Cards are never put back into the deck between rounds.
4. If any total is **≥ `TARGET_SCORE`**, the game ends (section 9). Otherwise the dealer passes on and the next round starts after `ROUND_END_SECONDS`.

### 6.4 Running out of cards

When a card must be drawn and the deck is empty, shuffle the discard pile (with the game seed) into a new deck. Cards in lines stay where they are, busted lines included. If the discard pile is also empty, F9.

## 7. Action cards

An action card is played on **any active player, including the one who drew it**. The player who drew it chooses (a pending choice). If they are the only active player, it goes on them (F8). The card sits in the target's line until the round ends; it scores nothing.

- **Freeze:** the target banks their line and is out of the round (frozen). A player with no cards can be frozen and banks 0.
- **Flip Three:** the target takes the next three cards, one at a time, each resolved as a Hit:
  - It stops early if they **bust** or get a **Flip 7** (which ends the round; pending actions are discarded).
  - Numbers, modifiers and actions all count toward the three. A duplicate saved by a Second Chance counts too.
  - A **Second Chance** drawn is handled at once (below).
  - A **Freeze** or **Flip Three** drawn is set aside and resolved **after** the three, in the order drawn, only if the target hasn't busted (F6). The target chooses where each goes.
  - Flip Threes can chain: a deferred Flip Three runs fully, including its own deferred actions, before the next one.
- **Second Chance:** kept in the line. If the player already has one, they must give this one to another active player who has none (a pending choice); if nobody qualifies, it's discarded. When it saves a player, it and the duplicate go to the discard pile at once.

During the deal, an action dealt to a player is resolved the same way before the next player is dealt.

## 8. Scoring

```
round score = 0                                             if busted
            = (sum of number cards) × (2 if ×2 in line, else 1)
              + (sum of +2/+4/+6/+8/+10 in line)
              + (15 if Flip 7)
```

- The 0 counts toward a Flip 7 but adds nothing.
- Modifiers with no numbers still score (a lone +6 is 6); a lone ×2 is 0.
- Action cards score nothing.
- A Flip 7 is reached at exactly 7 different numbers; the round ends then, so a line never holds more.

**Worked examples** (each is a test)

| Line | Score |
| --- | --- |
| 11, 5, 12, +4 | 28 + 4 = **32** |
| 3, 11, 5, 7, 10 | **36** |
| 3, 11, 5, 7, 10, ×2 | 36 × 2 = **72** |
| 3, 11, 5, 7, 10, +10 | 36 + 10 = **46** |
| 3, 11, 5, 7, 10, 9, 4 (Flip 7) | 49 + 15 = **64** |
| 26 in numbers, +6, ×2 | 26 × 2 + 6 = **58** (never 64) |
| +6 only | **6** |
| ×2 only | **0** |
| 0, 1, 2, 3, 4, 5, 6 (Flip 7) | 21 + 15 = **36** |
| 8, 9, 8 (busted, ×2 and +10 in line) | **0** |

## 9. Game end and winning

- The game ends **at the end of the round** in which at least one total reaches `TARGET_SCORE` (200). Reaching 200 first doesn't win: the **highest total** does. (A player on 205 who stays can be passed in the same round by one on 192 who draws a 10 and a 12, finishing on 214.)
- **Tie for the top (F4):** only the tied players play another round, a full normal round among them (the dealer is the next tied player after the last dealer). Repeat until one leads. Everyone else's totals are frozen.
- The result: the winner, every player's total, rounds played, and each player's Flip 7s and busts.
- Players who left the game can't win; their total shows but isn't ranked.

## 10. Disconnects and leaving

- **Away (dropped):** keeps their seat (D51, D56). On their turn or pending choice, the timer is `AWAY_TURN_SECONDS`, then F7's automatic choice. They slide back in when they return.
- **Left or banned:** out of the game for good (`onPlayerLeft`). If active, they're out of the round and their line scores 0. A pending choice of theirs: the action card is discarded; a spare Second Chance goes by F7's rule. They're skipped as dealer.
- If only one seated player remains, the game ends and they win.
- Late arrivals spectate. Spectators see everything players see.

## 11. What each player sees (`view`)

Everything is public except the deck order (F10). Every viewer gets the same view, plus their own available moves:

- each seated player: name, total, line (cards in draw order, marked duplicate on a bust), status (active, stayed, busted, frozen, left, sitting out in a tiebreak), Second Chance held, round score so far, Flip 7 progress (n/7)
- dealer, whose turn it is, any pending choice (who, which card, eligible targets) and its deadline
- deck count and discard count (no contents)
- round number, `TARGET_SCORE`, tiebreak flag
- the last round's summary until the next round starts

## 12. Moves

| Move | Who | When |
| --- | --- | --- |
| `{type: "hit"}` | Player whose turn it is | Their turn, no pending choice |
| `{type: "stay"}` | Same | Same, and their line has a card |
| `{type: "target", playerId}` | Player with a pending action | `playerId` is an eligible active player |
| `{type: "give", playerId}` | Player with a spare Second Chance | `playerId` is active, not them, holds none |

Refusal reasons, shown to the player: "It's not your turn", "You need a card before you can stay", "Choose a player who's still in the round", "They already have a Second Chance", "Wait for the cards". No live moves (D55): every move saves once.

## 13. Pacing

The engine resolves a Hit, a Flip Three or a whole deal in one step, so the server is never waiting on animation. The UI plays the events one card at a time, `REVEAL_MS` apart. The next turn's deadline and the earliest accepted move start after `REVEAL_MS` × the cards revealed, so nobody acts on a card they haven't seen ("Wait for the cards", quiet).

## 14. Screens and interactions

**Phone (portrait):**

- Top: round, target, deck count, the turn timer.
- A list of player rows, the current player highlighted and kept in view: name, total, status chip, Second Chance icon, dealer chip, n/7, and the line as small cards (numbers in a row, modifiers and actions above them, as the rulebook lays them out).
- Your own row is pinned at the bottom above two large buttons, **Hit** and **Stay**, enabled only on your turn (Stay disabled with no cards).
- A pending choice opens a sheet: "Freeze who?" / "Flip Three on who?" / "Give your Second Chance to?" listing eligible players with their line and total; yourself first where allowed.
- Bust, Freeze, Flip 7 and Second Chance saves get a short banner on the affected row.

**PC:** the same rows as a table around a central deck and discard pile; buttons and the choice sheet in the same places.

**Round summary** (`ROUND_END_SECONDS`): each player's round score and the change to their total, the Flip 7 player first, busts marked; then the next round deals.

**Results:** standings by total, the winner on top, then rounds played and Flip 7s and busts per player. Play again and Return to room come from the platform (D51).

Components come from `packages/ui` (shadcn/ui); card faces are our own design.

## 15. Settings (`config.ts`)

| Name | Default | Host can change |
| --- | --- | --- |
| `TARGET_SCORE` | 200 | Yes, 100–500 in steps of 50 |
| `TURN_SECONDS` | 30 | Yes, 10–120 |
| `AWAY_TURN_SECONDS` | 10 | No |
| `ROUND_END_SECONDS` | 8 | No |
| `REVEAL_MS` | 600 | No |
| `FLIP_7_COUNT` | 7 | No |
| `FLIP_7_BONUS` | 15 | No |
| `MIN_PLAYERS` / `MAX_PLAYERS` | 3 / 18 | No |

## 16. Free-tier budget

Turn-based and small: one move per Hit or Stay, a few per round per player, each saved once with one alarm. A 10-round game with 18 players is about 1,000 moves, far below the daily 100,000 rows written (D33).

## 17. Edge cases (each becomes a test)

**Deck**
- the deck has 94 cards: 79 numbers with *n* copies of *n* and one 0, the 6 modifiers, 3 of each action
- same seed, same deck and dealer

**Deal and turns**
- the deal starts after the dealer and ends with them; the dealer passes on each round
- an action dealt pauses the deal until resolved
- a player Flip Three'd during the deal still gets their dealt card if active; a frozen or busted one is skipped
- a Flip 7 during the deal ends the round before everyone is dealt
- Stay with no cards is refused; Stay with only a modifier or Second Chance is allowed
- turns skip stayed, busted and frozen players
- the last active player keeps taking turns until they stay, bust or Flip 7

**Bust and Second Chance**
- a duplicate number busts and scores 0, whatever modifiers are in the line
- a duplicate with a Second Chance discards both and the player stays active
- a second Second Chance must be given to an active player without one
- a spare Second Chance with nobody eligible is discarded
- a spare Second Chance with one eligible player goes to them without asking
- unused Second Chances go to the discard pile at round end
- a modifier never busts

**Actions**
- Freeze can target yourself, and banks your line
- freezing a player with no cards banks 0
- the only active player must take their own action card, without a choice
- an action can only target active players
- Flip Three stops on a bust
- Flip Three stops on a Flip 7, which ends the round and discards pending actions
- a Second Chance drawn in a Flip Three is kept or passed at once
- a Freeze or Flip Three drawn in a Flip Three waits until all three are drawn
- deferred actions are dropped if the target busted
- deferred actions resolve in draw order; a Flip Three among them runs fully before the next (F6)
- freezing yourself with a deferred Freeze still lets you place your second deferred action
- every card drawn in a Flip Three counts toward the three, a saved duplicate included

**Scoring**
- every worked example in section 8
- the 0 counts toward a Flip 7
- players still active when someone Flip 7s bank their lines

**Deck running out**
- an empty deck reshuffles only the discard pile; lines stay in place, busted ones included
- cards from a round go to the discard pile, not back into the deck
- an empty deck and discard pile end the round with active players banking (F9)

**Game end**
- the game ends at the end of the round where a total reaches the target, not mid-round
- a player who passes the target leader in the same round wins
- a tie for the top plays a tiebreak round with only the tied players, repeated until one leads
- a player who left can't win
- one remaining seated player wins at once

**Platform**
- moves out of turn are refused with a reason
- a choice for an ineligible player is refused with a reason
- when the timer runs out, a player with a card stays and one without hits; an action's target is the player themselves (F7)
- an away player's turn uses `AWAY_TURN_SECONDS`
- a leaving player's pending action is discarded and they're skipped as dealer
- moves before the revealed cards have played out are refused quietly (section 13)
- the view never contains the deck order

## 18. Learn-controls tour (v2)

Hit and Stay buttons, a player's line and n/7, the Second Chance icon, the target sheet, the deck count.

## 19. Open questions

- Show each player's bust odds as an optional hint? Off for now (F10).
- A second deck for more than 18 players, if a game night ever needs it.

## 20. Implementation checklist

- [ ] 0xx — `pnpm new-game bust-or-bank "Flip 7"`; deck, deal, turns, scoring and game end with the tests in section 17
- [ ] 0xx — Actions: Freeze, Flip Three chains, Second Chance passing; timers, away and leaving
- [ ] 0xx — Screens: phone rows, Hit/Stay, the choice sheet, round summary, results, PC table
- [ ] 0xx — Play-test with 3, 8 and 18 test players; goes live by dropping `devOnly`
