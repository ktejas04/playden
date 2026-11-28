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
| F7 | **(ours)** Turn timer (`TURN_SECONDS`, default 30; the rulebook has none). When an online player's timer runs out the server **plays for them**: one random legal move from the game seed (Hit or Stay, any eligible target or recipient; Hit when they have no card), the same as the host's Play for them (F12), and whatever happens, happens. Away players are waited for instead (F12) | 2026-11-23 |
| F8 | **(ours)** A choice with only one possible answer is made for the player (an action when you're the only active player goes on you; a spare Second Chance with one eligible player goes to them) | 2026-11-23 |
| F9 | **(ours)** If the deck and the discard pile are both empty when a card must be drawn, the round ends at once and every active player banks as if they had stayed | 2026-11-23 |
| F10 | **(ours)** No card-counting help: players see how many cards are left in the deck and the discard pile, not which ones. Every card in front of a player is public, so nothing but the deck order is hidden | 2026-11-23 |
| F11 | Id `bust-or-bank`, display name **Flip 7** while D17 holds (private, free, unindexed). If PlayDen opens to strangers or takes money, the display name becomes **Bust or Bank**; the id and every record stay as they are (D64) | 2026-11-23 |
| F12 | **(ours)** **Away players are waited for**, as in Sketch Battle. Moves that need no choice still happen for them (their dealt card; F8's single-answer choices). When an away player has a real choice (Hit or Stay, a target, a Second Chance recipient), the game pauses: their timer stops and everyone sees "Waiting for <name>". After `AWAY_WAIT_SECONDS` (60) the host gets **Keep waiting**, **Play for them** or **Ban from game**. **Play for them** makes one random legal move from the game seed (Hit or Stay, any eligible target or recipient), and whatever happens, happens; the next real choice pauses again. If the away player is the host, host passes on after 60 s (D40) and the new host gets the options. A returning player gets a fresh `TURN_SECONDS` | 2026-11-23 |
| F13 | **(ours)** Round end as Sketch Battle's summary: a modal card everyone taps **Continue** on; away players aren't waited for, and a player who tapped can start the next round `FORCE_NEXT_SECONDS` (10) after tapping (SB5). Then the dealer chip moves to the next seat and the round opens with a "Round 4 · Meera deals" banner, no 3-2-1 (the platform's 3-2-1 runs only at game start). The banner-only start is a trial | 2026-11-23 |
| F14 | **(ours)** Every seat's score is public and live: a token shows the **banked total**, and this round's points beside it in a chip: amber while they can still be lost, green with a tick once banked (stayed or frozen), red "Bust" on a bust. The total never includes points at risk: that tension is the game (changed 2026-11-26 after the owner's play test; it was total + round points). Every line is public. Nothing is counted for the player beyond that (F10) | 2026-11-26 |
| F15 | Owner's screens (2026-11-23, revised 2026-11-26): a round table on phone and PC alike (**a true circle, "Monte Carlo": emerald felt, a turned mahogany rail, a thin brass pinstripe**, sized by the width or height left, whichever is smaller; walnut was found muddy and navy with a black rail plain; the owner picked Monte Carlo from ten felt-and-rail designs on 2026-11-28, `gameplay/flip7/v3 (2026-11-26)/table-designs (felt + rail)/`), each player a token around it, you always at the bottom; draw and discard piles in the middle; cards fly from the draw pile to the player they go to (the `motion` library, D65, for card flights only). Hit and Stay in a docked panel, not a modal (a trial). Layout reference: Blood on the Clocktower's town square (`gameplay/botc.png`), our own art (D17) | 2026-11-23 |
| F16 | Owner's play test (2026-11-26, `gameplay/flip7/`, task 042): the cards are the game, so they are the largest, most readable thing on screen. One card shape for every card (numbers, modifiers, actions); number colours have their own palette, not the player palette; no text under 12 px; no D chip or Flip 7 dots on the table (the cards and the round banner say it); the hand panel shows seven number slots as the Flip 7 progress; Hit and Stay at Sketch Battle's sizes; at game over the game draws nothing under the platform's results | 2026-11-26 |
| F17 | Owner (2026-11-28): a drawn card is seen by everyone, as when a real card is turned over. A card drawn on a turn or in a Flip Three turns face up in the middle of the table at full size, holds so all can read it ("Ben drew 7"), then flies to where it ends up. The next decision and its timer start only once it has (section 13), so no time is added or taken. Freeze and Flip Three wait face up in the middle while their drawer picks; the deal stays quick, small cards to each seat | 2026-11-28 |
| F18 | Owner (2026-11-29): nobody saw the card that ended the game; the results replaced the table at once. The round that decides the game now plays out like any other: its last card is revealed and lands, then a "Final round" summary names the winner and stays up `FINAL_SUMMARY_SECONDS`, with no countdown or buttons (as Sketch Battle's last result), then the platform's results. The game reports its result only then (phase `final`, then `over`), as Sketch Battle shows its last round before its results | 2026-11-29 |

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
4. If any total is **≥ `TARGET_SCORE`**, the game ends (section 9). Otherwise the round summary opens, and after Continue the dealer passes on and the next round starts (F13).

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

- **Away (dropped):** keeps their seat (D51, D56) and their line, Second Chance and total.
  - The deal goes on for them: they get their card. Single-answer choices are made for them (F8).
  - A real choice of theirs (Hit or Stay, a target, a Second Chance recipient) pauses the game: the timer stops and everyone sees "Waiting for Asha… 0:42" (F12).
  - After `AWAY_WAIT_SECONDS` the host gets **Keep waiting** / **Play for them** / **Ban from game**. Play for them makes one random legal move from the seed, and the next real choice pauses again. Keep waiting asks again after another `AWAY_WAIT_SECONDS`.
  - If the away player is the host, host passes on after 60 s (D40) and the new host gets the options.
  - On return they get a fresh `TURN_SECONDS`.
- Away players don't hold up the round summary's Continue (F13).
- **Left or banned:** out of the game for good (`onPlayerLeft`). If active, they're out of the round and their line scores 0. A pending choice of theirs: the action card is discarded; a spare Second Chance goes to a random eligible player (from the seed). They're skipped as dealer. Their seat stays on the table, empty.
- If only one seated player remains, the game ends and they win.
- Late arrivals spectate. Spectators see everything players see.

## 11. What each player sees (`view`)

Everything is public except the deck order (F10). Every viewer gets the same view, plus their own available moves:

- each seated player: name, colour, seat, total, round points so far, line (cards in draw order, the duplicate marked on a bust), status (active, stayed, busted, frozen, away, left, sitting out in a tiebreak), Second Chance held, Flip 7 progress (n/7)
- dealer, whose turn it is, any pending choice (who, which card, eligible targets) and its deadline, or "waiting for" an away player and since when
- deck count and discard count (no contents)
- round number, `TARGET_SCORE`, tiebreak flag
- the round summary and who has tapped Continue, until the next round starts
- for the host only: the away options once `AWAY_WAIT_SECONDS` has passed

## 12. Moves

| Move | Who | When |
| --- | --- | --- |
| `{type: "hit"}` | Player whose turn it is | Their turn, no pending choice |
| `{type: "stay"}` | Same | Same, and their line has a card |
| `{type: "target", playerId}` | Player with a pending action | `playerId` is an eligible active player |
| `{type: "give", playerId}` | Player with a spare Second Chance | `playerId` is active, not them, holds none |
| `{type: "continue"}` | Any seated player | Round summary |
| `{type: "startNext"}` | A player who tapped Continue | `FORCE_NEXT_SECONDS` after their tap |
| `{type: "away", choice: "wait" \| "play" \| "ban"}` | Host | The away options are showing |

Refusal reasons, shown to the player: "It's not your turn", "You need a card before you can stay", "Choose a player who's still in the round", "They already have a Second Chance", "Wait for the cards", "Only the host can decide". Ban goes through the platform's `game.ban` (D59). No live moves (D55): every move saves once.

## 13. Pacing

The engine resolves a Hit, a Flip Three or a whole deal in one step, so the server never waits on animation. The UI plays the events one card at a time, `REVEAL_MS` apart for a hit, `FLIP_THREE_REVEAL_MS` for each of a Flip Three's cards (F17), and `DEAL_REVEAL_MS` for the deal, so an 18-seat deal takes about 5 s). The next turn's deadline and the earliest accepted move start after `REVEAL_MS` × the cards revealed, so nobody acts on a card they haven't seen ("Wait for the cards", quiet).

## 14. Screens and interactions

### 14.1 The table (phone and PC)

The same round table on every screen (F15): a circle of emerald felt inside a turned mahogany rail with a thin brass pinstripe, as large as the width or the height left allows (the game panel fills the window, D67). Every avatar is centred exactly on the rail ring, whatever the player count; the name plate always hangs just below it. Seats size themselves from their share of the ring (large, medium, small), so 8, 10, 12 and 18 players stay uncrowded. You always sit at the bottom; everyone else follows in seat order clockwise. Spectators see seat 1 at the bottom.

**A seat (token):**
- avatar circle in the player's room colour (D34, `colorOf`) with initials; name under it; a "You" chip on yours
- **score (F14):** the total score, large, and a chip for this round: amber "+21" (at risk), green "✓ +21" after staying or "❄ +21" after a Freeze (safe), red "Bust" (lost)
- shield on a Second Chance holder
- their cards in front of the token, toward the middle, numbers first, then bonus and action cards; placed in px just clear of the seat's own avatar and name plate; the fan narrows to its share of the ring as players are added; tap to see them large
- the player whose turn it is: one **ring around the token that drains with the timer**, red in the last quarter
- status:
  - **busted:** dimmed, red ✗, the duplicate outlined
  - **frozen:** dimmed, ❄
  - **stayed:** dimmed, ✓
  - **away:** greyed, away icon; on their choice, "Waiting for Asha… 0:42" in the middle
  - **left:** an empty seat

**The middle:** the deck and the discard pile, straight (not tilted), each with its count in a badge on the card and its label below. A phone-sized table (under 400 px) has no room for them: it shows only the short status in the middle, and the last move with the deck and discard counts sits at the top of the action panel under the table. Otherwise the middle shows whose turn it is (`text-2xl`) and one line for the latest event ("Asha froze Ravi", `text-base`). "Round 4 · Target 200" sits in the board's top-left corner.

**Hand panel:** PC, a rail beside the table as tall as it; phone, below the table. Your cards, large and always the same size: **Numbers x/7 for a Flip 7** with seven slots (filled, then empty outlines), then **Bonus and action cards** in the same card shape and text size: bonus cards (+2 to +10, ×2) and a Second Chance stay until the round ends or the Second Chance is used; a Freeze or Flip Three shows only while its drawer picks a target, then leaves the hand (the engine keeps it in the line until the round's discard, so this is display only; the same rule applies to the cards on the table and in the round summary), with an empty slot saying where they go; then **Total score** and **This round** (just the points, in the chip's colour; "Bust" on a bust). On a short PC rail the section labels give way to "x/7 numbers" in the header. Each card shows its number once. Tap another player's cards and theirs replace yours, with "← My cards"; it switches back to yours when your turn starts.

### 14.2 Your turn

**HIT** (yellow, the main action) and **STAY** with the timer bar, at Sketch Battle's sizes: `xl` buttons in a centred block on PC, full width on a phone. On PC they sit at the bottom of the hand panel, so nothing moves when your turn starts; on a phone they dock at the bottom of the screen. Stay is disabled with no cards. PC keys: H = Hit, S = Stay.

### 14.3 Choosing a player

When you draw Freeze or Flip Three, or a spare Second Chance:
- a prompt in the middle: "Flip Three — choose a player", with the timer
- every eligible token pulses; the others dim. You first where allowed
- tap a token, then confirm on the chip that appears ("Flip Three on Asha ✓"); tap elsewhere to change
- everyone else sees "Ravi is choosing who to freeze…"

Then it plays out by itself: Freeze ices the token over; Flip Three sends three cards to their stack one at a time, with busts, saves, Flip 7 and any deferred action following (the target picks those the same way).

### 14.4 Animations

`motion` (D65) only for cards moving between places; everything else with `tw-animate-css`. Reduced motion: fades only.

- **Card draw (F17):** the card turns face up in the middle of the table at full size (about a fifth of the table across), with its caption ("Ben drew 7", "You drew 7") from the start, holds, then shrinks straight into its own place in the drawer's fan, which the fan keeps empty for it from the start, so nothing lands on top and then shifts; `REVEAL_MS` in all (turn about 0.6 s as the card lifts off the felt, hold about 1.25 s, fly about 0.6 s; owner found 1.4 s rushed), `FLIP_THREE_REVEAL_MS` for each of a Flip Three's three. The fan, the hand panel, the round score and the numbers count change when it lands. The middle's status text gives way while a card is there. Nobody's buttons are live until it has landed ("Revealing the card…"). Reduced motion: the card fades in and out in the middle
- **Freeze or Flip Three:** revealed the same way, then waits face up in the middle ("Pick a player" / "Esha is picking") until its drawer picks; then it flies to the target. A round banner gives way to it
- **The deal:** one card to each seat in order, starting after the dealer
- **Bust:** the revealed duplicate shakes inside a red ring ("Ben busts!"), then flies to their fan; the token shows the bust when it lands
- **Freeze:** the token frosts over and shows "Banked 24"
- **Second Chance save:** the revealed duplicate gets a teal ring ("Second Chance saves Ben") and flies to the discard pile
- **Second Chance given:** the card flies from one token to the other
- **Flip 7:** the 7th number is revealed in a gold ring ("Ben: Flip 7!"); no separate banner. **Round end:** until the round's last card lands, the table shows the round as it ended (each hand, the round chips, the totals before banking); the round summary opens a beat (600 ms) after it lands, and the summary marks the Flip 7. The middle's status text waits while any card is in the air, the deal included, so it never flickers card by card. **Game end (F18):** the deciding round ends the same way, then "Final round" with the winner for 6 s, then the results
- **Your turn:** the panel slides up; Android phones vibrate once
- **Round end:** cards sweep from every stack to the discard pile
- **New round:** the D chip slides to the next token, then the "Round 4 · Meera deals" banner

### 14.5 Round summary (F13)

A modal card over the table, as Sketch Battle's: one row per player, the Flip 7 player first, then by round points; the round points, the total counting up, busts and freezes marked; "Next dealer: Meera". **Continue** at the bottom, a tick by each name that tapped; after `FORCE_NEXT_SECONDS`, those who tapped get **Start next round**.

### 14.6 Results, away and spectators

- **Results:** the platform's results (D51) only: standings by total with the winner on top, then Play again or Return to room. The game draws nothing under them (F16).
- **Host's away options:** a small card for the host only: "Asha has been away 1 min" with Keep waiting, Play for them, Ban from game.
- **Spectators:** the same table, no turn panel; the bottom reads "Spectating · you can join the next game". They can open any player's cards.
- **Chat:** nothing is hidden, so the game sets `roomChatDuringPlay` (D63): spectators and players share room chat all game. Game chat stays for players.

Components come from `packages/ui` (shadcn/ui); card faces and tokens are our own design.

## 15. Settings (`config.ts`)

| Name | Default | Host can change |
| --- | --- | --- |
| `TARGET_SCORE` | 200 | Yes, 100–500 in steps of 50 |
| `TURN_SECONDS` | 30 | Yes, 10–120 |
| `AWAY_WAIT_SECONDS` | 60 | No |
| `FORCE_NEXT_SECONDS` | 10 | No |
| `REVEAL_MS` | 2400 | No |
| `FLIP_THREE_REVEAL_MS` | 1600 | No |
| `FINAL_SUMMARY_SECONDS` | 6 | No |
| `DEAL_REVEAL_MS` | 300 | No |
| `FLIP_7_COUNT` | 7 | No |
| `FLIP_7_BONUS` | 15 | No |
| `MIN_PLAYERS` / `MAX_PLAYERS` | 3 / 18 | No |

## 16. Free-tier budget

Turn-based and small: one move per Hit, Stay or choice, a few per round per player, each saved once with one alarm. A 10-round game with 18 players is about 1,000 moves, far below the daily 100,000 rows written (D33).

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
- when an online player's timer runs out, the server makes a random legal move from the seed for them, the same as Play for them (F7)
- an away player's real choice pauses the game and stops the timer; their dealt card and single-answer choices still happen (F12)
- the host gets the away options only after `AWAY_WAIT_SECONDS`, and only the host can use them
- Play for them makes a random legal move from the seed (same seed, same move), and the next real choice pauses again
- Keep waiting asks again after another `AWAY_WAIT_SECONDS`
- a returning player gets a fresh `TURN_SECONDS`
- the round summary waits for every connected player's Continue, not away players'
- Start next round is refused before `FORCE_NEXT_SECONDS` after the player's own tap, and for players who haven't tapped
- a token's score is the total plus round points so far, and the total alone after a bust
- a leaving player's pending action is discarded and they're skipped as dealer
- moves before the revealed cards have played out are refused quietly (section 13)
- the view never contains the deck order

## 18. Learn-controls tour (v2)

The turn panel, a token's score and pips, opening a player's cards, choosing a player, the draw pile count.

## 19. Open questions

- Show each player's bust odds as an optional hint? Off for now (F10).
- A second deck for more than 18 players, if a game night ever needs it.

## 20. Implementation checklist

Plan: `docs/plans/05-chat-and-quick-games.md`.

- [x] 039 — Host-aware moves and card motion (platform)
- [x] 040 — Engine: deck, deal, turns, actions, scoring, game end, timers, away and leaving, with the tests in section 17
- [ ] 041 — Screens: the table, tokens, cards panel, turn panel, choosing a player, card flights, round summary, results
- [x] Play-test with 3, 8 and 18 test players; goes live by dropping `devOnly` (D68)
