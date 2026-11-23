# 038 — Room chat and game chat
Phase: 5 (Chat and quick games), platform part
Depends on: 017, 019, 019b
Touches: packages/protocol/src/messages.ts, packages/engine/src/{GameDefinition.ts, testing/*}, apps/server/src/config.ts, apps/server/src/room/{Room.ts, chat.ts (new), rateLimit.ts}, apps/server/tests/chat.test.ts (new), apps/web/src/room/{Chat.tsx (new), useRoomSocket.ts, GameScreen.tsx}, the room screen in apps/web/src/screens, packages/games/sketch-battle/{index.ts, tests/*}, docs/games/sketch-battle.md (Decisions)
Spec: docs/PROJECT.md D63

## Rules
- **Room chat** (`room`): everyone in the room reads and posts, in every room state (idle, setup, playing, results). It closes with the room.
- **Game chat** (`game:<id>`): only while a game is playing. Without `chat` in the game's definition there is one channel, `game:all`, for all seated players. A game may define `channels(state)` (e.g. `game:team-a`, `game:team-b`) and `canPost(...)` per phase. Game channels close, and their history goes, when the game ends.
- While a game is playing, seated players aren't sent room chat messages, only `chat.unread` counts, unless the game sets `roomChatDuringPlay`. When the game ends they get the room history and the count clears.
- Spectators and people not in the game read and post in room chat only. They never see game channels.
- Each connection gets `chat.channels` (what it may read, and whether it may post in each) whenever that changes: join, game start or end, phase change, ban, leave.
- Every message is checked: Zod (`text` trimmed, 1–`CHAT_MAX_LENGTH` characters), the channel is one the sender may post in, and the game's `canPost` agrees. A refused message gets an `error` with the reason.
- Rate limit per connection: `CHAT_LIMIT`, separate from `MOVE_LIMIT`. Messages over the limit are dropped quietly.
- History: the last `CHAT_HISTORY` messages per channel, kept in memory and saved like live moves (D55, never one save per message). It's sent as `chat.history` on join, reconnect and Play here. It's not stored in D1.
- A message carries `{id, channel, from (player id), text, at (server time)}`. Names and colours come from the room snapshot.

## Sketch Battle
- No `roomChatDuringPlay`: spectators see the word (D46).
- Game chat is one channel per team. Nobody posts during choose, countdown, drawing or the showdown (otherwise the drawer could type the word). Everyone can post during the result, summary and between rounds. Guesses stay in the game's own feed.
- Record this as an SB decision in `docs/games/sketch-battle.md` (D57).

## Settings (`apps/server/src/config.ts`)
- `CHAT_MAX_LENGTH = 200`
- `CHAT_HISTORY = 50`
- `CHAT_LIMIT = { perSecond: 1, burst: 5 }`

## Steps
1. Tests first (`apps/server/tests/chat.test.ts`):
   - room chat reaches everyone in the room in idle and setup
   - mid-game, a spectator's room message reaches spectators but not seated players, who get `chat.unread`
   - the same with `roomChatDuringPlay` reaches everyone
   - game chat reaches seated players only, and a spectator can't post in it
   - per-team channels: team A never receives team B's messages
   - `canPost` refusing gives an `error` with the reason
   - too long, empty or unknown-channel messages are refused
   - over the rate limit is dropped quietly
   - history on join and reconnect; game history gone after the game ends; room history kept after Play again
   - a banned or departed player loses the game channels at once
2. Contract: `chat?: GameChatRules` in `GameDefinition.ts`. The contract kit checks that `channels` members are seated players and that `canPost` always gives a reason when it refuses.
3. Protocol messages and Zod schemas.
4. Room wiring (`chat.ts` keeps channels, history, unread counts; `Room.ts` routes).
5. Web: one chat panel with tabs, Room and Game (or Team). Phone: a sheet opened from a chat button with an unread badge. PC: a side column. Use shadcn/ui components.
6. Sketch Battle's `chat` rules and their tests.

## Done when
- [ ] Tests above pass
- [ ] Owner has tried it on a phone and a PC: room chat in setup, game chat mid-game, spectators' chat hidden from players until the end
- [ ] pnpm typecheck, lint, test pass
