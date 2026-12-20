# PlayDen — Master Project Doc

Last updated: 2026-11-13 · Owner: Tejas Kumar

## How to use this doc

This is the single source of truth for PlayDen. Everything (code, docs, plans, tasks, agent instructions, local setup) lives in one folder, `D:/Projects/PlayDen`, and this doc is `docs/PROJECT.md` there. If code, a task or a model's idea disagrees with this doc, the doc wins until the doc is changed.

**Doc set**

| Path in D:/Projects/PlayDen | What it holds | Who updates it |
| --- | --- | --- |
| `AGENTS.md` | Short rules for any AI agent, pointing here | Rarely |
| `CLAUDE.md` | Points Claude to `AGENTS.md` | Never |
| `README.md` | Plain-language explanation of the project for humans, plus how to run it | When features or setup change |
| `docs/PROJECT.md` | This doc: the technical design: decisions, architecture, practices, phases | Owner, or an agent when a decision changes |
| `docs/design/<topic>.md` | System designs too big for this doc, e.g. `rooms-and-games.md` | When the design changes, with a decision here |
| `docs/games/<game-id>.md` | One spec per game: rules, scoring, edge cases, UI flow, tests | Written before the game is built |
| `docs/plans/<phase>.md` | Plan for one build phase, broken into tasks | Before each phase starts |
| `docs/tasks/NNN-<slug>.md` | One small task each, with steps and done criteria | Created per phase; ticked when done |
| `docs/explanations/<topic>.md` | Plain-language notes on how a part works, for humans | After a part is built |

**Reading order for any new session (human or AI)**

1. `AGENTS.md`
2. This doc: Decisions log, System architecture, Code practices, Agent playbook
3. `docs/design/rooms-and-games.md` if you touch rooms, the lobby or how games run in a room
4. The spec of the game you are touching, if any
5. The task file you were given

**Rules**

- Never change a decision silently. Changing one means updating the Decisions log in the same change (a game's rule decisions go in its spec instead, D57).
- Anything not decided here: choose the simplest option, then add it to the log.
- Sections are short on purpose. Don't add background; add decisions.

## Overview and goals

PlayDen is a private, invite-only web platform where our WhatsApp community of 50–100 players creates or joins a room and plays together, on phone or PC, with no paywall. It replaces six scattered game sites and Board Game Arena's premium gate with one place, our own rules and our own games.

**Who it's for:** our community only. Peak target is 100–200 players online at once across many rooms.

**Principles**

- **Ship small, ship fast.** A playable v1 in hours beats a polished v1 in weeks. Every feature in this doc is tagged v1 or later.
- **Free to run.** Everything fits free tiers at our size. If we outgrow them, we pay roughly $5–20/month, covered by members.
- **Server is the referee.** The server holds the true game state, checks every move and sends each player only what they may see.
- **Mobile first.** Every screen works one-handed in portrait on a phone, and scales up to PC.
- **Games are plugins.** The platform never knows game rules. A new game is one folder that implements a fixed contract.
- **Tunable by config.** Timers, points and caps live in per-game settings files, so we tune after real game nights without code changes.

## Decisions log

Every agreed decision in one place. Sections below explain the details.

| # | Area | Decision | Date |
| --- | --- | --- | --- |
| D1 | Product | Private, invite-only site for our WhatsApp community; no paywall | 2026-11-10 |
| D2 | Product | v1 = platform basics + Sketch Battle only; ship in hours, iterate | 2026-11-10 |
| D3 | Product | **Changed by D62.** Game order: Sketch Battle (v1); Codenames, Secret Hitler (v2); Trio, Flip 7 (v3) | 2026-11-10 |
| D4 | Hosting | Everything on Cloudflare free tier: one Worker (static assets + API + WebSockets), Durable Objects, D1, Realtime SFU | 2026-11-10 |
| D5 | Hosting | One free `*.workers.dev` address for site and server; no domain until needed | 2026-11-10 |
| D6 | Stack | TypeScript monorepo, pnpm, React + Vite + Tailwind, Vitest | 2026-11-10 |
| D7 | Realtime | WebSockets; one Durable Object per room, one Lobby object; server is authoritative | 2026-11-10 |
| D8 | Engine | Games are pure, deterministic modules implementing one `GameDefinition` contract | 2026-11-10 |
| D9 | Fairness | All timing and scoring use server receive time | 2026-11-10 |
| D10 | Access | v1 Google sign-in + admin approval queue; no passcode, no phone OTP | 2026-11-10 |
| D11 | Voice | **Changed by D69.** v2, Cloudflare Realtime SFU (raw, not RealtimeKit); phase-based muting by game | 2026-11-10 |
| D12 | UX | Mobile-first portrait layouts; learn controls tour via `data-tour` tags | 2026-11-10 |
| D13 | Code | Modular: games never import each other or server code; comments only where non-obvious | 2026-11-10 |
| D14 | Sketch Battle | First team to guess 200, second team a flat 100 however late, no guess 0, as the original (an earlier draft of ours used a time-ratio formula) | 2026-11-11 |
| D15 | Sketch Battle | Winner's drawer stays; the losing team rotates to its next connected player, who picks the word. No streak points: a streak of 2+ gives the challenger a head start of `3 + (streak − 2)` s, uncapped by default (cap in `config.ts`) | 2026-11-11 |
| D16 | Sketch Battle | Final round "the showdown": all round words in one shared shuffled order, drawers rotate per word, no timer, ends when one team finishes; 100 per word guessed, +100 for finishing, as the original (an earlier draft of ours had a 2000 bonus) | 2026-11-11 |
| D17 | Copyright | PlayDen stays private to our WhatsApp community (about 100, never more than 200) and free, so games based on existing titles keep their real names (Codenames, Secret Hitler, Flip 7, Trio…) so players recognise them. Conditions: brand names appear only behind sign-in, never in the domain, the public sign-in page or page titles; search engines are blocked (`robots.txt` disallow-all plus a `noindex` meta, not added yet); we copy rules only, never a publisher's art, card text, word lists, code or assets. Secret Hitler is CC BY-NC-SA 4.0, so we credit its creators and stay non-commercial. Sketch Battle's rules follow drawbattle.io; its name, look, animations and word list are our own. If PlayDen ever opens to strangers or takes money (ads, paid tiers, donations tied to games), brand-named games get original names first | 2026-11-12 |
| D18 | Workspace | Everything lives in `D:/Projects/PlayDen`; `AGENTS.md` holds agent rules, `CLAUDE.md` points to it | 2026-11-10 |
| D19 | Access | Site, API and WebSockets share one origin so the login cookie is first-party (Safari blocks third-party cookies) | 2026-11-10 |
| D20 | Access | Google OAuth app published to production (testing mode needs a tester list and caps at 100 users); basic scopes only, no logo (a logo forces Google review). Publishing needs a homepage and `/privacy` page, so it happens after the first deploy; until then, Testing mode with test users | 2026-11-10 |
| D21 | Process | Phase 2 (Setup) includes Google sign-in, the approval queue and the admin page; the Sketch Battle spec is written right after Setup, before phase 4 | 2026-11-10 |
| D22 | Access | Admins are the emails in the `ADMIN_EMAILS` secret, auto-approved on sign-in and never bannable; every other account is `pending`, `approved` or `banned` in D1 | 2026-11-10 |
| D23 | Hosting | No per-PR preview deploys in v1 (Worker preview URLs don't support Durable Objects); pushes to `main` deploy production; try changes locally first | 2026-11-10 |
| D24 | Stack | Google OAuth via `arctic`; plain fetch handler on the server and a tiny path router on the web (no Hono, no React Router); git hooks via `core.hooksPath`, no hook package | 2026-11-10 |
| D25 | Access | Session = random token in an HttpOnly, Secure, SameSite=Lax cookie; only its SHA-256 hash is stored in D1; 30-day expiry | 2026-11-10 |
| D26 | Docs | `README.md` explains the project in plain language; `docs/PROJECT.md` stays the technical design and decisions doc | 2026-11-10 |
| D27 | Local dev | Vite (5173) proxies `/api` and `/auth`, WebSockets included, to Wrangler dev (8787) so the browser sees one origin, as in production | 2026-11-10 |
| D28 | Process | The agent decides when to commit, but anything the owner can try (a feature, screen or flow) is committed only after the owner has tested it and confirmed. Pure docs can be committed when done. Messages are short `[ADD] …`, `[FIX] …` or `[UPDATE] …` | 2026-11-11 |
| D29 | Stack | Pinned: TypeScript ~6.0 (typescript-eslint doesn't support 7 yet), Vitest ^4.1; ESLint 10, Prettier 3, Node 20+, pnpm 11. Workers tests use `@cloudflare/vitest-plugin` (the renamed vitest-pool-workers) | 2026-11-10 |
| D30 | UI | Use a component library, never hand-rolled widgets or animations: shadcn/ui (Radix + Tailwind) in `packages/ui`, added with the `shadcn` CLI as a dev dependency. We design flows and layouts, not components | 2026-11-10 |
| D31 | Database | Drizzle ORM: `apps/server/src/db/schema.ts` is the single source of truth for tables and DB types; `drizzle-kit generate` writes the SQL migrations that Wrangler applies to D1; no hand-written SQL | 2026-11-10 |
| D32 | UX | Light and dark themes; follows the device's setting by default, with a Light / Dark / Device switch in the header (Device shows a phone, tablet or monitor icon to match), remembered per device (`next-themes`) | 2026-11-10 |
| D33 | Hosting | Checked Cloudflare pricing: incoming WebSocket messages bill 20:1 as requests, outgoing are free, hibernating rooms cost no duration. Rechecked 2026-11-13: every storage `put()` and every `setAlarm()` is a row written (100,000 a day free), and each alarm firing is a request, so fast games need D55 to fit | 2026-11-13 |
| D34 | UX | Visual identity "card table under a lamp": felt green (dark `#0F211B`, light sage `#EEF4EF`), game-token yellow for main actions, ivory letter tiles for room codes and the join box, coral/teal/sky/lilac player colours (stable per player). Bricolage Grotesque for headings, Geist for text. Buttons are game pieces (bottom edge, lift on hover, press on tap; motion off for reduced-motion). Lists sit in one panel with dividers. Page scrolls with hidden scrollbar; header has "‹ Lobby" (except on room pages, which have one exit per screen instead: D51) and an avatar menu; main actions in a sticky bottom bar | 2026-11-10 |
| D35 | Rooms | A room exists only once created (`POST /api/rooms` picks a free code); unknown or closed codes return "Room not found". A room closes 60 s after it becomes empty (`ROOM_EMPTY_CLOSE_MS`), replacing "30 minutes". Joining needs the Join button; no auto-join on the 4th letter | 2026-11-10 |
| D36 | Access | Statuses: pending, approved, declined, banned. Decline (waiting only) lets the person ask again after `ASK_AGAIN_AFTER_MS` (5 s while testing; raise before launch). Block = ban for someone never approved; Unblock returns them to Waiting, Let back in restores a former member. Sign out lives in the avatar menu | 2026-11-10 |
| D37 | Database | Drizzle rebuilds a SQLite table to change a CHECK constraint; on D1 that drops the old table, which cascades and deletes all sessions (everyone is signed out once). Avoid CHECK changes on `users` after launch, or accept a one-time sign-out. Generate column additions and constraint changes as separate migrations | 2026-11-10 |
| D38 | Brand | Logo: ivory "P" letter tile on a felt-green rounded square (`apps/web/public/favicon.svg`), used as favicon and header mark. No logo on the Google consent screen until we own a domain (a logo triggers Google review). PNG app icons come with the PWA in phase 3 | 2026-11-11 |
| D39 | Hosting | `wrangler.toml` top level is local dev (placeholder D1 id, secrets from `.dev.vars`); production is `[env.production]` (real D1 id, secrets via `wrangler secret put --env production`). Remote commands pass `--env production`, so local work never touches the production database | 2026-11-11 |
| D40 | Rooms | The room's creator is host (or the first player in, if the creator never joins). When the host is gone, host passes to the longest-seated player and stays with them if the old host returns. A host whose connection drops (a reload, an app switch) keeps host for 60 s away (`AWAY_GRACE_MS`) first; leaving or being removed passes it at once (019). In a room, admins open Members in a side sheet so the room stays connected | 2026-11-11 |
| D41 | Rooms | Joining a room is one WebSocket: the Worker reads the session once and forwards to the room, which answers with a snapshot or refuses with a close code (4401 signed out, 4403 not allowed, 4404 not found), since browsers can't read a failed upgrade's HTTP status. A room link starts its socket before React loads, the last known account is kept in localStorage so screens draw at once while `/api/me` revalidates, and hashed assets are cached for a year (`_headers`) | 2026-11-11 |
| D42 | Rooms | **Changed by D59: only the host removes, admins included, and never a player seated in a running game.** The host or an admin can remove a player from a room, in the lobby or mid-game. Nobody can remove themselves or an admin (admins are never bannable, D22), so a host can't remove an admin but an admin can remove the host, and host then passes on as usual. The removed player's tabs all close with `ROOM_CLOSE.removed` (4410) and they can't rejoin that room until it closes; the list lives only in the room's storage. Removing is not banning: the account is untouched | 2026-11-11 |
| D43 | Product | The first game is **Sketch Battle** (id `sketch-battle`; always called Sketch Battle, never by the original's name), built in five game phases: core round, full match, showdown, settings and words, polish. Spec: `docs/games/sketch-battle.md` | 2026-11-11 |
| D44 | Sketch Battle | In round 1, and after a round nobody guessed, a random team (from the game seed) picks the word, with no head start. Teams are 2–8 players each; how even they are is the players' call (no size-gap rule, 018) | 2026-11-11 |
| D45 | Sketch Battle | Words come from our own strict English list. Hindi or Hinglish packs come later, only if asked for | 2026-11-11 |
| D46 | Rooms | Anyone not on a team when a game starts, or who joins mid-game, is a spectator: they see the word, both canvases and both guess logs, and can't guess. They join a team in the next game; no moving onto teams between rounds for now | 2026-11-11 |
| D47 | Fairness | The other team's canvas reaches players only as a coarse block preview the server builds, never as strokes, until their own team has guessed the word. Hidden information never leaves the server | 2026-11-11 |
| D48 | Local dev | Test-player sign-in for local testing: on only with `DEV_LOGIN=true` in `.dev.vars` and only for localhost or private network addresses (404 everywhere else). A test player is an approved account `<slug>@dev.playden.invalid`, admin only if listed in `ADMIN_EMAILS`. For those requests over plain http the session cookie drops `Secure`, so phones on the Wi-Fi keep it; every other cookie stays Secure. Kept out of production three ways: `[env.production.vars]` pins `DEV_LOGIN = "false"`, production hosts are never local, and the sign-in card exists only in Vite dev builds | 2026-11-11 |
| D49 | Rooms | One connection per player in a room: opening the room on another device or tab moves the seat there (keeping its place in the seating order, no host change), and the old one shows "You're playing on another device" with Play here, like Meet's "Switch here". Close code `ROOM_CLOSE.replaced` (4409). A replaced tab remembers it per room until Play here or a deliberate Join, so a reload doesn't take the seat back. Accounts stay signed in on every device | 2026-11-12 |
| D50 | Engine | Each game is a package `@playden/game-<id>` with a rules entry (pure, server-safe) and a `/view` entry (React, web only), created by `pnpm new-game`. The contract gains name, summary, teams, devOnly, configSchema, moveSchema, and `setup(seats, config, seed, now)`. Every game passes the shared contract kit (`@playden/engine/testing`), and `checks/` machine-checks isolation, engine purity, layout and registries in `pnpm test`. Tap Race started as a dev-only test game and went live as the first game (D54) | 2026-11-12 |
| D51 | Rooms | Rooms and games design (`docs/design/rooms-and-games.md`): Lobby (home) → Room (members, one host, one game session at a time) → Game session (game participants: Playing or Spectating; everyone else is just in the room). Room states Idle → Setup → Playing → Results. In setup everyone chooses Join game or Spectate until the host taps Start; the host is always joined; arrivals land in the room and choose from a popup (Spectate only once the game has started). Results offer Play again (setup with the same game, settings and players pre-joined) or Return to room. The host can End game (Ended early: no winner, not recorded) and ban a player from the game for that session. While Playing, only players can be host. A dropped player keeps their seat for the whole game (away); Leave game frees it. Host passes after 60 s away (changes D40). Spectators are chosen, not leftovers (changes D46) | 2026-11-12 |
| D52 | Rooms | One room at a time per person, in any role, so nobody plays two games at once. Opening a second room asks "Leave ABCD and join WXYZ?"; joining leaves the first room exactly like Leave room. Enforced by the Lobby object (it knows each person's current room), built with it; until then two rooms are possible but unsupported | 2026-11-12 |
| D53 | Engine | Game settings are the game's own: its config can be any shape, checked by its `configSchema`. A game with settings exports a `Settings` view (`GameSettingsProps`: config, canEdit, onChange) beside its screen, registered with `webGame(definition, Screen, Settings)`. The platform only wraps it: a **Settings** button in setup for everyone (buttons in order: Invite, Settings, Change game for the host), opening a popup with the game's view; the host can change things, everyone else sees plain values, updated live every change checked on the server, kept for Play again. Common controls (number stepper, choice, on/off) and a field-list form are optional building blocks in `@playden/ui` (`components/settings`, `lib/settingFields`); a game using fields tests them against its schema with `settingProblems` | 2026-11-13 |
| D54 | Product | Tap Race goes live as PlayDen's first game: a one-minute warm-up so the group tries rooms, teams, settings and the countdown before Sketch Battle. New games still start dev-only (`pnpm new-game`) and go live by dropping `devOnly`. Every player connection may send at most 10 game moves a second (burst 10, `MOVE_LIMIT`); faster ones are dropped quietly, so a script can't use up the free tier (D33). Switching games on and off from the admin page waits for the kill switch in Platform extras | 2026-11-13 |
| D55 | Engine | **Live moves and lean saves.** A game's `apply` may mark a transition `live` (moves that arrive many times a second, like strokes and wrong guesses): the room applies it to the table it keeps in memory, sends each viewer only the game's `delta`, and doesn't save. Every other change saves the table once, which also carries any unsaved live changes. While live changes are unsaved, a timer keeps the room awake (at most `LIVE_MAX_UNSAVED_MS`, then it saves). A game with `delta` also defines `applyDelta(view, delta)` (the phone's half; the contract kit checks that every delta rebuilds the view exactly) and gets `game.delta` messages, numbered per viewer under an `epoch` that changes when the room reloads (a phone that sees a gap or a new epoch sends `game.resync` for the full view), and the full `game.view` only on join, reconnect and resync. Games show their own moves faded until confirmed with `@playden/ui/lib/pending`. The alarm is booked only when its time changes. A game may set its own per-connection `moveLimit` instead of D54's default. The contract kit checks that a live transition never changes `nextDeadline` | 2026-11-13 |
| D56 | Engine | **Presence for games.** Games may define `onPresence(state, awayIds, now)`; the room calls it when a player mid-game drops or returns, so games can skip away players (Sketch Battle's rotation and ready-up). `onPlayerLeft` still means the seat is gone for good | 2026-11-13 |
| D57 | Docs | `docs/PROJECT.md` describes PlayDen as a system: its Decisions log holds platform, product and process decisions. Each game's rules, and the decisions about them, live only in its own spec (`docs/games/<id>.md`, section "Decisions"). Game rows already in this log (D14–D16, D44–D47) stay as history | 2026-11-13 |
| D58 | Database | **Game records in D1.** Live play stays in each room's own storage; D1 keeps a permanent record, written by the room at a few moments only (room opened and closed, game set up, started, ended, replaced). Tables: `rooms` (id, code, created_by, created_at, closed_at; codes repeat over time), `games` (id, room_id, game_type, `status` setup → playing → finished or ended_early, `is_active`, created_by (who set it up; never changes), host_id (the current host, updated whenever host passes on), config, created_at, started_at, ended_at, winning_team, `summary` JSON from the game's optional `recordSummary(state)`) and `game_participants` (game_id, user_id, role, team, score, left_early, leave_reason: left, banned from the game, or removed from the room; written at Start and at the end, nothing during setup). `status` is the game's lifecycle; `is_active` marks the room's current game (at most one per room): a row goes inactive when the host switches game in setup (a new row is made), on Play again or Return to room, and when the room closes. No `rooms.current_game_id` and no room status: both follow from these rows. No `room_members` or lobby tables yet. A failed D1 write is retried and logged, and never holds up the game. No `CHECK` constraints on these tables (D37). Early-ended games are stored as `ended_early` and left out of future stats (changes D51's "not recorded") | 2026-11-13 |
| D59 | Rooms | **Ban vs Remove, admins in rooms, and who was in a room.** Ban is a game action: the host takes a player's seat in this session (setup or play); they stay in the room, can spectate and play the next game. Remove is a room action: the host takes someone out of the room; they can't rejoin until it closes. A player seated in a running game can't be removed: the host bans them first (the server refuses with "They're playing. Ban them from the game first"); the host's game screen offers only Ban, and Remove stays on the room screen (no new UI). Admins are regular people inside rooms unless they're host: only the host can remove anyone, the host can ban or remove an admin, and an admin who isn't host controls nothing in the room; admin power lives on the admin page (approvals, account bans, D22). A drop is never a departure: a seated player keeps their seat for the whole game and slides back in; anyone else away past the 60 s grace is gone. D1 adds `room_members`, one row per visit (id, room_id, user_id, joined_at, left_at, leave_reason: left, removed, timed_out, room_closed): a visit starts on arrival and ends on a final departure, coming back starts a new visit so earlier ones keep their reason (as games keep their old rows), and at most one visit per person per room is open; `game_participants.leave_reason` is left or banned. Changes D42 (admins could remove anyone and couldn't be removed; removal worked mid-game) | 2026-11-13 |
| D60 | Product | Sketch Battle goes live (drops `devOnly`, as Tap Race did in D54) so the owner can test the full game with real players under real load; FIX commits follow from what that finds. Polish (035–037) and the Platform extras still come before the full community release | 2026-11-18 |
| D61 | Platform | A game may refuse a move quietly (`{ ok: false, reason, quiet: true }`): the move only came too late to count, so the room drops it and sends the player no error. Sketch Battle uses it for strokes and clears that arrive after the drawer's turn ended (a teammate's correct guess, time up, the showdown handoff), which used to pop up "Only the drawer can draw" mid-line | 2026-11-18 |
| D62 | Product | **Flip 7 and Trio come before Codenames and Secret Hitler.** They are turn-based card games with no timers, live moves or voice, and a small hidden hand that `view` already handles, so they are the cheapest games to add and give game nights variety beyond Sketch Battle. Order now: room and game chat (038), Flip 7, Trio, game night, voice, Codenames, Secret Hitler. Each still needs its spec in `docs/games/` before it is built. Changes D3 | 2026-11-23 |
| D63 | Platform | **Chat in two levels.** *Room chat*: everyone in the room reads and posts, for the room's whole life (idle, setup, playing, results); it is where people pick the next game, and where spectators and non-players talk during a game. *Game chat*: only while a game runs, read and posted by its seated players; a game may split it (e.g. one channel per team) and decides per phase who may post (`chat` in the contract). While a game runs, seated players don't receive room chat (it shows only an unread count) unless the game sets `roomChatDuringPlay`, because spectators may see hidden information (the Sketch Battle word, D46). Each person is sent only the channels they may read, like `view`. Chat lives in the Room object (last `CHAT_HISTORY` messages per channel, sent on join), saves like live moves (D55), is never stored in D1, and closes with the room; game channels close when the game ends. Messages are plain text, at most `CHAT_MAX_LENGTH` characters, rate-limited per connection (`CHAT_LIMIT`). Replaces the single "in-room text chat" row in Scope. Task 038 | 2026-11-23 |
| D64 | Copyright | **Brand-named games get a neutral id.** A game based on an existing title shows its real name under D17, but its id (which never changes and is stored in every game record, D58) is our own name, ready to become the display name if D17's conditions ever end. Flip 7 is `bust-or-bank` ("Bust or Bank"). Codenames, Secret Hitler and Trio get theirs when their specs are written. Before the first brand-named game goes live, D17's `robots.txt` and `noindex` are added | 2026-11-23 |
| D65 | UI | **`motion` for card movement.** Cards flying between places on the table (a pile to a player, a player to the discard pile) need animation between two points, which `tw-animate-css` can't do and D30 rules out by hand. `motion` is added to `packages/ui` for that only; every other animation stays `tw-animate-css`. First used by Flip 7 (F15); added in its screens task | 2026-11-23 |
| D66 | Product | **More quick games after Trio: Skull, Just One, Love Letter, Fake Artist, then No Thanks!** Same reasons as D62: turn-based or everyone-at-once, no voice or chat (clues and bids are structured moves, not messages), small state. Just One (3–12 online, co-op) and Fake Artist (5–10, reuses the Sketch Battle canvas) are picked because Trio, Skull and Love Letter stop at 6 and game nights have 8–12 people. No Thanks! is optional filler. Each gets a spec first and a neutral id (D64); word lists are our own (D17). Backups if game nights grow: 6 Nimmt!, Herd Mentality, Hues and Cues; Magical Athlete later (about 30 character powers to test). Order now: chat (038), Flip 7, Trio, game night 1, Skull, Just One, Love Letter, Fake Artist, No Thanks!, then voice, Codenames, Secret Hitler. Extends D62 | 2026-11-23 |
| D67 | UI | **Games get the whole window.** While a game runs, its panel fills the height left under the room title block (kept as Sketch Battle has it), on every game; a board sized by height uses `useFitHeight` from `packages/ui`. A game's screen that draws nothing leaves no empty panel. `GameViewProps.colorOf(id)` hands games the room's colour slot per player so in-game avatars match the room's (D34). The role badge is hidden once a game is over. From Flip 7's play test; task 042 | 2026-11-26 |
| D68 | Product | **Flip 7 goes live** (drops `devOnly`, as Tap Race in D54 and Sketch Battle in D60), after the owner's play tests of task 042: the Monte Carlo table, a drawn card revealed full size in the middle (F17), and the deciding round shown before the results (F18). Its room summary names the target score, not a fixed 200, as the host sets it | 2026-11-29 |
| D69 | Voice | **Price and voice channels changed by D70.** **Voice comes next, on Cloudflare RealtimeKit instead of the raw SFU.** D11 chose the raw SFU because RealtimeKit had no free tier; it is now free in beta, with a planned 10,000 participant-minutes a month free after (then $0.002/min), which covers weekly game nights (12 people × 3 h ≈ 2,200). The raw SFU knows only sessions and tracks, so we would write rooms, joins, leaves, reconnects and mute state ourselves; RealtimeKit's SDK gives rooms, mute, speaking indicators and roles (presets) out of the box, on the same Cloudflare SFU and TURN, so no infrastructure moves. If voice use passes the free allowance (about 30 people in voice several nights a week), switch the connection layer to the raw SFU (1,000 GB/month free). Voice goes before more games because Codenames, Secret Hitler and Wavelength are built with it and it is the biggest unknown left; game night 1 runs now on Sketch Battle and Flip 7 with a WhatsApp call. Order now: voice; then Trio, the D66 quick games (Skull, Vegas, Just One, Love Letter, Fake Artist) and the voice games (Codenames, Secret Hitler, Wavelength), picked by what game nights ask for. Vegas joins the quick games; No Thanks! moves to backups. Changes D11, D66 | 2026-11-30 |
| D70 | Voice | **One opt-in voice call per room; games only mute; audio-only pricing.** *Price* (Cloudflare's pricing page, read 2026-12-11): RealtimeKit is billed now, not a free beta; every account gets 10,000 participant-minutes a month free, then $0.0005/min for audio-only participants ($0.002/min is the audio and video rate D69 quoted). Whether a participant is audio-only is set by their preset, so every PlayDen preset is audio-only. 7–8 people, 1 h, 3 nights a week ≈ 6,000 min/month, $0; 40,000 min/month ≈ $15. *Model*: a room has one RealtimeKit meeting. Nobody is connected until they tap "Join voice", and they stay connected across games until they tap "Leave"; nothing connects for players who never join. People use it to talk in the lobby, pick games and chat through no-voice games. There is no separate game voice channel: while a game runs, the game decides per phase who may speak (`voice` in the contract, like `chat` in D63), and spectators may not speak while a game runs, as with room chat (D63). *Muting* (API reference, read 2026-12-11): the server can mute players (`active-session/mute`, `mute-all`), but a muted player can unmute themselves if their preset lets them produce audio (`allow_unmute` is ignored). So a game mute is a server mute plus the unmute button disabled in PlayDen until the phase ends, which is enough for a private group. A hard block is a listen-only preset (`can_produce: NOT_ALLOWED`), given when joining, so it needs a rejoin; used only if soft mutes are abused. Whether a preset change applies to someone already connected is not documented; the voice task checks it on a phone. A second meeting is needed only for groups that must not hear each other (team-private channels, Mafia's night channel, spectators talking during a game); none is planned. Replaces the two voice levels (room and game channel) planned alongside D63. Changes D69 | 2026-12-11 |
| D71 | Local dev | **A tunnel link for testing before production.** The microphone needs https (or `localhost`), so phones can't test voice on `http://<pc-ip>`. `cloudflared tunnel --url http://localhost:5173` gives a free `https://<random>.trycloudflare.com` link to the local site that friends on any network can open; Vite allows `*.trycloudflare.com`. A tunnel link is public, so test-player sign-in (D48) works there only when the request carries `DEV_TUNNEL_KEY` from `.dev.vars`: the link passes it as `?tunnel=<key>`, the tab keeps it, and sign-in sends it as a header. Without the key, or on any other public host, it stays 404. Extends D48; task 043 | 2026-12-11 |
| D72 | Voice | **Everyone is in the room's call, muted; no-voice games take their players out.** Entering a room joins its voice call automatically, muted, so there is no Join voice step; the mic icon unmutes, and the browser asks for the microphone only at the first unmute. Leave voice keeps someone out until they tap Join voice (also after a failed join, so nothing retries in a loop); a dropped room connection doesn't end the call. A game declares `voice: "room"` to keep its seated players in the call (voice games, which add mute rules per phase later); any other game is a no-voice game: its seated players step out of the call at Start and come back, muted, only when they leave the game or the room goes back to idle (they stay out through results and Play again), while spectators and everyone else keep talking. Players are taken out on their own phones (D70's soft rules). The room's meeting is still made on the first join, about a second after the room opens, and is marked inactive (`PATCH …/meetings/{id}` `status: INACTIVE`) when the room closes, so old tokens can't rejoin it; an idle meeting costs nothing, meetings can't be deleted, and a failed call changes nothing. Minutes now count from entering a room (8 people × 2 h × 3 nights a week ≈ 12,500 a month ≈ $1.25). Changes D70; task 043 | 2026-12-11 |
| D73 | Voice | **Spectators and room-only people are one audience; in voice games they only listen.** Everyone in the room who is not seated in the game (spectators, and people in the room but not in the game) is the *audience*. In a game that keeps the call (`voice: "room"`, Codenames first), seated players talk and the audience stays in the call listen-only: muted by the room through RealtimeKit's mute, with Unmute disabled. In a no-voice game D72 stands: its seated players are fully out of the call (they neither hear nor talk) and the audience talks freely. Players listening in during a no-voice game was considered and left for later, if game nights ask for it. Later, Flip 7, Trio and Sketch Battle may become `voice: "room"` games so players can banter; by this rule their audience then only listens (in Sketch Battle a talking audience would give the word away) | 2026-12-20 |
| D74 | Voice | **An idle device leaves voice after 10 minutes.** RealtimeKit bills every minute someone is in the call, muted or not, and D72 puts everyone in a room in it, so a forgotten tab would bill all night. After 10 minutes alone in the call, or muted with the page out of view, the device leaves voice with a short notice and stays out until Join voice. Seated players of a no-voice game are out of the call anyway, so a game with no audience bills nothing. Estimate: 8 people × 2 h ≈ 960 minutes a night, about 10 nights a month inside the free 10,000 | 2026-12-20 |
| D75 | Voice | **Dropped and left connections leave the call; people are counted once.** A killed app never says goodbye, and a background tab's goodbye can stall, so RealtimeKit kept the connection (and billed it) until it timed out: the call showed 3, 4, 5 in voice for two people, and a leftover connection could take over someone's speaking light. Each person is one RealtimeKit participant (one device per person, D49), and RealtimeKit's kick removes every connection of a participant, so the room kicks someone from the call when their last room connection drops (they show as away) and when their device says it left voice (`voice.leave`: Leave voice, idle leave, or its call dropped). Joins don't kick: RealtimeKit may carry a kick out late and hit the new connection. A device kicked or dropped from the call rejoins on its own, muted, after 3 s; dropped again within a minute, it gives up until Join voice. Under Join voice the room shows why voice is off. Browsers group connections by PlayDen id, so the count and speaking lights show each person once | 2026-12-20 |

## Scope: v1 vs later

v1 is one game, room codes and Google sign-in with approval: enough to run a real game night, and auth is done once. Everything else is built later on the same foundation, so nothing in v1 is thrown away.

| Feature | Version | Notes |
| --- | --- | --- |
| Create/join room by code or link | v1 | 4-letter code, shareable link |
| Google sign-in + approval queue | v1 | Only approved members can create or join rooms |
| Display name | v1 | Chosen at first sign-in; used in every room |
| Admin page: approve, ban | v1 | Minimal list with buttons |
| Reconnect after drop | v1 | Rejoin the same seat within 60 s |
| Sketch Battle | v1 | Full rules incl. streaks, head starts, the showdown; built in five game phases (D43) |
| Spectators | v1 | Watch both teams; join a team in the next game (D46) |
| Mobile-friendly layout | v1 | Portrait-first |
| Room chat and game chat | v1 | Two levels (D63); Sketch Battle's guesses stay in its own feed |
| Trio, Flip 7 | v2 | Turn-based card games, no voice; before Codenames (D62) |
| Codenames | v2 | Built with voice (D69) |
| Secret Hitler | v2 | Needs voice |
| Voice chat | v2, next (D69, D70) | Cloudflare RealtimeKit; one opt-in call per room, games mute by phase (D70) |
| Learn controls tour | v2 | Per game, phone and PC |
| Rules card + hints toggle | v2 | Per game |
| Capacity caps + kill switch | v2 | Admin page grows these |
| Stats and leaderboards | v3 | Needs the database |
| Interactive tutorials, bots | Later | Only if people ask |
| Heavier games (Catan, Splendor, …) | Later | One at a time, by demand |

## System architecture

Players load the site and open one WebSocket, all from one Worker address; the Worker checks the login cookie and routes that socket to the right Room object, which runs the game.

```
                         +------------------------+
                         |        Players         |
                         |  phone or PC browser   |
                         +------------------------+
                pages    |        WebSocket       |   audio (v2)
          +--------------+            |           +---------------+
          v                           v                           v
+-------------------- Cloudflare, free tier -------------------------------+
|  +----------------+      +------------------+      +-----------------+   |
|  |    Web app     |      |    API worker    |      | Voice relay (v2)|   |
|  | static assets, |      | Google login,    |      | RealtimeKit     |   |
|  | PWA, screens   |      | routes sockets   |      +-----------------+   |
|  +----------------+      +------------------+               ^ mute rules |
|                       /           |           \             |            |
|                      v            v            v            |            |
|  +----------------+      +------------------+      +-----------------+   |
|  |   Database     |      |   Lobby object   | ---> |   Room object   |   |
|  | D1: users,     |      | room codes, live |      | one per room:   |   |
|  | sessions       |      | list, caps       |      | sockets, state, |   |
|  +----------------+      +------------------+      | timers, hidden  |   |
|                                                    | info            |   |
|                                                    +-----------------+   |
|                                                             | loads rules|
|                                                             v            |
|                                                    +-----------------+   |
|                                                    |  Game modules   |   |
|                                                    | pure rules, one |   |
|                                                    | folder per game |   |
|                                                    +-----------------+   |
+--------------------------------------------------------------------------+
```

**What happens on one move**

1. A player taps "guess"; the browser sends `move` over its WebSocket.
2. The Room object parses it with the game's `moveSchema`, then calls `validate` and `apply` on the table it keeps in memory, timed with server time.
3. A **live** transition (D55) is not saved; any other is saved once, as one row.
4. The Room sends each viewer only what they may see: the game's `delta` for that viewer if the game has one, otherwise their full `view`.
5. Browsers update from it. If the game's next deadline changed, the Room books its alarm for it.

| Component | Owns | Never does |
| --- | --- | --- |
| Web app | Screens, input, drawing canvas, countdown display | Decide anything about the game |
| API worker | Serving the site, Google login, sessions, room routing | Hold game state |
| Lobby object | Room codes, live room list, caps | Run games |
| Room object | One room's players, state, timers, chat channels, who may speak (from the game's voice rules) | Contain game rules |
| Game modules | Rules, scoring, what each player may see | Network, storage, clocks |
| Database | Users, approvals, login sessions; the record of rooms, games and who played (D58) | Live game state (that lives in each room's own storage) |
| Voice relay (v2) | Forwarding audio | Decide who may speak |

## Tech stack and repo layout

One TypeScript monorepo, all deployed to Cloudflare. TypeScript end to end means the server and browser share game types, and AI models write React and TypeScript better than anything else.

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | React + Vite + Tailwind | Fast to build, mobile-friendly, best AI support |
| App shell | Installable PWA | "Add to home screen" on phones |
| Hosting + realtime server | One Cloudflare Worker with static assets + Durable Objects | Site, API and sockets on one origin; one object per room; WebSockets with hibernation |
| Database | Cloudflare D1 (SQLite) + Drizzle ORM | Users, approvals, login sessions, and the record of rooms and games (D58). One schema file drives types and migrations |
| Auth | Google OAuth (free) via a small OAuth library + our own session cookie | No auth service to pay for or depend on |
| Voice (v2) | Cloudflare RealtimeKit (D69) | Rooms, mute and speaking indicators built in; 10,000 participant-min/month free, then $0.0005/min audio-only (D70) |
| Package manager | pnpm workspaces | Monorepo with shared packages |
| Tests | Vitest | Game engines are pure functions, easy to test |
| CI/CD | GitHub Actions | Run tests and deploy on every push to main |
| Local dev | Wrangler dev | Runs the Worker and objects on your machine |

**Repo layout**

```
PlayDen/              D:/Projects/PlayDen
  apps/
    web/              React frontend (lobby, room, game UIs)
    server/           Worker (serves web build, auth, API), Lobby object, Room object
  packages/
    engine/           Game contract, seeded RNG, view props, contract test kit (/testing)
    protocol/         WebSocket message types shared by web + server
    ui/               Shared components (timer, scoreboard, canvas, tour)
    games/
      tap-race/       the first game (a one-minute warm-up); same layout for every game (see Code practices)
      sketch-battle/
  checks/             architecture checks: game isolation, engine purity, layout, registries
  scripts/            start-local.mjs (pnpm start), new-game.mjs (pnpm new-game)
  docs/               PROJECT.md, games/, plans/, tasks/, explanations/
  AGENTS.md           rules every AI agent follows
  CLAUDE.md           points to AGENTS.md
  README.md           how to run locally
```

Each game folder is its own package, `@playden/game-<id>`, holding its rules, UI, settings, rules card, controls tour and tests. `pnpm new-game <id> "<Name>"` creates it and registers it; nothing else in `apps/` changes (D50).

## Game engine contract

Every game implements the same small interface, as pure deterministic functions with no networking or UI inside. The Room object calls these; it never knows the rules itself.

The full, commented contract is `packages/engine/src/GameDefinition.ts`; this is its shape.

```ts
interface GameDefinition<State, Move, View, Config, Delta = unknown> {
  id: string;                    // "sketch-battle", lowercase-hyphenated, never changes
  name: string;                  // "Sketch Battle"
  summary: string;               // one line for the game picker
  minPlayers: number;
  maxPlayers: number;
  teams?: TeamRules;             // count, min/max size, largest allowed size gap
  devOnly?: boolean;             // listed only on local dev servers
  defaultConfig: Config;         // timers, points, caps
  configSchema: ZodType<Config>; // the room validates host settings with it
  moveSchema: ZodType<Move>;     // the room parses every move with it before validate

  setup(seats: Seat[], config: Config, seed: number, now: number): State;
  validate(state: State, playerId: string, move: Move, now: number): { ok: true } | { ok: false; reason: string; quiet?: true }; // quiet: dropped without an error (D61)
  apply(state: State, playerId: string, move: Move, now: number): { state: State; events: GameEvent[]; live?: true };
  view(state: State, playerId: string | "spectator"): View;
  delta?(before: State, after: State, viewer: string | "spectator"): Delta | null; // D55
  applyDelta?(view: View, delta: Delta): View;  // applyDelta(view(before), delta) = view(after)
  moveLimit?: { perSecond: number; burst: number }; // replaces the default 10/s (D54, D55)
  nextDeadline(state: State): number | null;   // when the server should wake up
  onDeadline(state: State, now: number): { state: State; events: GameEvent[] };
  onPlayerLeft(state: State, playerId: string): { state: State; events: GameEvent[] };
  result(state: State): GameResult | null;     // null while in progress
  chat?: GameChatRules<State>;                 // D63; without it: one game channel of all seated players, open all game
}

interface GameChatRules<State> {
  channels?(state: State): { id: string; label: string; members: string[] }[]; // e.g. one per team
  canPost?(state: State, playerId: string, channelId: string, now: number): { ok: true } | { ok: false; reason: string };
  roomChatDuringPlay?: true;   // seated players keep receiving room chat mid-game (no hidden information)
}
```

**Rules every game follows**

- **Server time only.** `now` comes from the server. Clients never report times, so speed scoring is fair and can't be faked.
- **Seeded randomness.** All shuffles use the seed, so any game can be replayed exactly from its seed + move log to reproduce a bug.
- **Human-readable rejections.** `validate` returns reasons like "Only the drawer can draw". The UI shows them, and learn mode reuses them.
- **Hidden information stays on the server.** `view` strips everything a player may not see (the word for guessers, roles in Secret Hitler, the key card for Codenames operatives). Never send full state to a browser.
- **Events drive the UI.** `apply` returns events ("team A guessed", "streak 3") that the UI animates and the game log records.
- **Tests first.** Each game's spec doc lists its edge cases; each becomes a Vitest test against `setup` / `apply`.
- **Plain JSON, never changed in place.** State, views and events are plain JSON (rooms store and send them as JSON), and every function returns new state instead of editing what it was given.
- **The contract kit checks all of this.** Every game's tests call `describeGameContract(game, fixture)` from `@playden/engine/testing`. It checks metadata, same-seed setup, plain JSON, no in-place changes, reasons on every rejection, no leaked hidden text, and plays seeded random games to the end.

## Rooms, lobby and realtime protocol

Each room is one Durable Object holding one WebSocket per player; a single Lobby object tracks which rooms exist. All messages are small JSON over WebSockets.

**Room lifecycle** (full design: `docs/design/rooms-and-games.md`, D51)

1. **Create:** from the Lobby (home), a 4-letter code (no look-alike letters such as O/0, I/1) and a link `/r/ABCD` (D35).
2. **Join:** open the link, signed in and approved; you're in the room under your display name.
3. **Idle → Setup:** the host picks a game; everyone chooses Join game or Spectate until the host taps Start.
4. **Playing:** players are fixed, arrivals can choose to spectate, the host can End game or ban a player from the game.
5. **Results:** the host taps **Play again** (setup with the same game, settings and players) or **Return to room** (Idle).
6. **Close:** the room deletes itself 60 seconds after the last player leaves (or 60 s after creation if nobody joins); its code then shows "Room not found" (D35).

**Reconnects and leaving** (details in the design doc, section 6)

- A dropped player keeps their seat for the whole game, shown as away, and slides back in whenever they return. Play here (D49) is never a drop.
- **Leave game** frees the seat at once and the game's `onPlayerLeft` runs.
- The host passes on after 60 s away, or at once when they leave. While Playing, only players can be host.

**Message types (shared `protocol` package, `messages.ts`)**

| Direction | Message | Purpose |
| --- | --- | --- |
| Client → server | `ping` | Clock offset and keep-alive, every 25 s |
| Client → server | `leave`, `remove` | Leave the room; the host removes someone (D42, D59) |
| Client → server | `game.pick`, `game.setConfig`, `game.join`, `game.switchTeam`, `game.shuffleTeams`, `game.spectate`, `game.leave`, `game.start`, `game.ban`, `game.end`, `game.playAgain`, `game.returnToRoom` | Session controls (D51, D53) |
| Client → server | `move` | A game move, checked by the game's `moveSchema`, e.g. `{type:"guess", text:"elephant"}` or a stroke batch |
| Client → server | `game.resync` (D55) | Ask for the full view after a gap in deltas |
| Client → server | `chat.send` (D63) | `{channel: "room" \| "game:<id>", text}` |
| Server → client | `snapshot`, `pong`, `removed`, `replaced`, `error` | Room members and host, clock, removal, Play here (D49), a refused message |
| Server → client | `game.status` | The session: phase, game, settings, players, spectators |
| Server → client | `game.view` | This viewer's full view (join, reconnect, resync, or games without `delta`) |
| Server → client | `game.delta` (D55) | What changed for this viewer, numbered |
| Server → client | `game.events`, `game.notice` | Events for animations; mid-game leave or ban notices |
| Server → client | `chat.channels`, `chat.history`, `chat.message`, `chat.unread` (D63) | Channels this person may read and post in; recent messages on join; a new message; room chat's unread count for seated players mid-game |

The client never assumes a move worked; it waits for the server's view or delta (it may show its own guess faded until then).

## Timers, fairness and drawing data

All timing is decided on the server; phones only display it. This is what makes speed-based scoring fair between a fast PC and a slow phone.

**Timers**

- The server sends a deadline as a timestamp, not a countdown. Each client counts down to it after correcting for its clock offset (measured with a ping on join).
- When the deadline passes, a Durable Object alarm fires `onDeadline` even if nobody sends anything. A room has one alarm, booked only when the earliest wake-up time changes (D55); each booking is a row written and each firing a request.
- Every scored action (a correct guess, a finished showdown word) is timed by when the server received it.

**Fairness limits.** Network delay between players is typically 50–150 ms. That's fine for guessing games where gaps are seconds long. Reflex games like Dobble would need extra handling and are out of scope.

**Fast moves (D55)**

- Moves that arrive many times a second (Sketch Battle's strokes and wrong guesses) are live: kept in the room's memory, sent to each viewer as a small `delta`, and saved with the next normal change instead of one by one.
- Everything else is saved at once, as one row: the room's `table` key holds the whole session and game state.
- A room keeps itself awake while it has unsaved live changes, so sleeping can't lose them. A crash or deploy loses at most the live changes since the last save.
- Games define who sees what in `view` and `delta`, so hidden information still never leaves the server (D47). Sketch Battle's drawing details are in its spec.

## Access control and admin

The site gates people, not links: a forwarded room link is useless to anyone who isn't approved.

**v1: Google sign-in + approval queue** (no passcode)

1. Member signs in with Google and enters a display name and who invited them.
2. Account stays pending until an admin approves it from the admin page.
3. Approved accounts can create and join rooms; pending ones see a waiting screen; banned ones see "access removed".
4. Admins can **decline** a waiting request: the person sees "Your request wasn't approved" and may **ask again** after `ASK_AGAIN_AFTER_MS`; repeat requests show an "Asked again" tag (D36).
5. Admins can **block** a request (spam, strangers) or **ban** a member. Both end their sessions and stop them asking again. In the Banned tab, former members get **Let back in** (member again) and blocked requests get **Unblock** (back to Waiting). In a room, only the host can remove someone, and admins have no room powers unless they're host (D59); a ban also ending the person's live room seat arrives with the Lobby in phase 3.
6. Admins are the emails in the `ADMIN_EMAILS` secret (comma-separated): auto-approved, never bannable.

Phone/OTP login is avoided because SMS and WhatsApp messages cost money per message.

**Capacity caps (config values, enforced by the Lobby)**

| Cap | Starting value |
| --- | --- |
| Live rooms at once | 25 |
| Players per room | Per game (e.g. Sketch Battle 4–16) |
| Active rooms per user | 1 |
| Players in voice at once (v2) | 100 |
| New rooms per user per hour | 10 |

When a cap is hit, the player sees "Server's full" with a queue position instead of an error. An admin kill switch stops new rooms without ending games in progress.

Cloudflare's free plan fails requests instead of billing when its limits are exceeded, so a leak can't produce a surprise bill.

## Voice chat (v2, next: D69, D70)

**How it works.** Browsers send live audio with WebRTC. Peer-to-peer (every phone sends to every other) breaks down past about 6 people on mobile data, so voice goes through an SFU (selective forwarding unit): each phone uploads one stream and the SFU forwards it to the others, and can choose who hears whom. TURN relays audio when a network blocks direct connections (common on mobile data). Before audio flows, browsers and the SFU exchange setup messages (signalling).

**Cloudflare RealtimeKit (D69).** RealtimeKit runs on Cloudflare's SFU and TURN and gives us rooms, joining and leaving, reconnects, mute, speaking indicators and roles (presets: who may speak, who may mute others) through its SDK. The Worker creates one RealtimeKit meeting per room and hands each person who joins voice a token; browsers connect to RealtimeKit directly. We write only the PlayDen side: who may speak in each phase, and the controls. The raw SFU (D11) stays the fallback if usage gets expensive: it knows only sessions and tracks, so we would write rooms and connection handling ourselves, with the Room object doing the signalling.

**One call per room, everyone in it muted (D70, D72).** Entering a room joins its call automatically, muted; the mic icon unmutes (the browser asks for the microphone at the first unmute), and Leave voice keeps someone out until Join voice. People use it to talk in the lobby, pick the next game and chat. There is no separate game voice channel: a game either keeps its players in the call (`voice: "room"`, with mute rules) or takes them out while it runs.

| Situation | Who may speak |
| --- | --- |
| Lobby, between games | Everyone in voice |
| A no-voice game (Flip 7, Trio, Sketch Battle, …) | Its seated players are out of the call from Start until they leave the game or the room goes idle; spectators and everyone else keep talking (D72) |
| A game built on voice (Codenames, Secret Hitler, Wavelength) | Seated players, minus whoever the phase mutes; spectators may not speak while it runs (as room chat, D63) |
| The room closes | The call ends; the meeting is marked inactive (D72) |

**Speaking rules, set by the game per phase** (`voice` in the contract, like `chat`)

- Codenames: spymasters muted while their team is guessing.
- Secret Hitler: executed players muted for the rest of the game; President and Chancellor muted during the policy step.
- Wavelength: the psychic muted while their team places the dial.
- Sketch Battle: everyone muted while a round is live. Just One: everyone muted during clue writing and comparing.

**Enforcing mute (D70).** The server mutes players through RealtimeKit's API (`active-session/mute`, `mute-all`), and PlayDen disables the unmute button until the phase ends. RealtimeKit lets a muted player unmute themselves if their preset allows producing audio, so this is a soft mute, enough for a private group. A hard block is a listen-only preset (`can_produce: NOT_ALLOWED`), given when joining, so applying it means a quick rejoin; used only if soft mutes are abused. The voice task checks on a phone whether a preset change reaches someone already connected.

**When a second meeting is needed.** Only when one group must not hear another: team-private channels, Mafia's night channel, or spectators talking among themselves during a game. None is planned; spectators use room text chat.

**Budget (D70).** Billed per participant-minute (one person connected for one minute; assume muted and listening people count). Every account gets 10,000 a month free, then $0.0005/min for audio-only participants, so every preset is audio-only. 7–8 people, 1 h, 3 nights a week is about 6,000 a month, $0; 8 people for 2 h, 3 nights a week is about 12,500, about $1.25; 40,000 a month is about $15. Move to the raw SFU (1,000 GB/month free) only if the bill passes about $15–20 a month. Check usage on the Cloudflare dashboard after the first voice nights.

**Phones.** Every provider has the same quirks to test: iOS Safari only plays audio after a tap, Bluetooth earbuds switch audio routes, and switching apps or networks drops the connection. Test on Android and iPhone, on Wi-Fi and mobile data.

**Player controls:** mute/unmute (muted on entry), Leave voice / Join voice, a speaking indicator on each seat; push-to-talk and per-player volume later.

## Mobile UX, learn controls and learn mode

Phones are the default device. A first-timer should go from a WhatsApp link to playing in under 30 seconds, with nothing to install.

**Mobile rules (v1)**

- Portrait-first layouts; PC gets a wider version of the same screen, not a different app.
- Light and dark themes, following the phone's setting unless the player picks one (D32).
- Touch targets at least 44 px; the main actions sit in a bottom bar within thumb reach.
- No hover-only controls; everything works by tap.
- Screen stays awake during play (Wake Lock API).
- Reconnect is invisible: phones drop sockets when the screen locks, so returning to the tab silently restores the seat.
- Drawing canvas works with finger, stylus and mouse; page scroll is locked while drawing.
- Keyboard-friendly guessing: the guess box stays visible above the phone keyboard.

**Learn controls tour (v2).** Every interactive element in a game screen carries a tag such as `data-tour="guess-box"`. Each game's `tour.ts` lists those tags with three lines each: what it is, what it does, when to use it. The tour finds each element wherever it sits on the current screen, so one script works for both phone and PC layouts. It starts from a "Learn controls" button in the room, and runs once automatically for first-time players of that game.

**Learn mode (v2)**

1. **Rules card:** a 60-second summary per game: goal, a turn, how you win, scoring.
2. **Hints toggle:** first-game hints shown on screen at key moments ("You're the drawer — pick a word").
3. **"Why can't I?"** Rejected moves show the engine's reason inline.
4. **Practice room:** a solo or small room with the hints toggle forced on.

Scripted tutorials and bots come later, only if people ask.

## Code practices and modularity

The codebase is built so a change to one game can never break another, and any model can make a change by touching the fewest files possible.

**Module boundaries (enforced by lint rules)**

| Package | May import | Must never import |
| --- | --- | --- |
| `packages/engine` | Nothing in the repo | Anything |
| `packages/protocol` | `engine` | `apps/*`, `games/*` |
| `packages/ui` | `engine`, `protocol` | `apps/*`, `games/*` |
| `packages/games/<id>` | `engine`, `protocol`, `ui` | `apps/*`, any other game |
| `apps/server` | `engine`, `protocol`, game registry | Game UI files |
| `apps/web` | Everything above | Server code |

**Adding a game:** run `pnpm new-game <id> "<Name>"`. It creates `packages/games/<id>/` with the standard layout and a small working game that already passes every check, adds one line to each registry (`apps/server/src/games.ts`, `apps/web/src/games.ts`) and the workspace dependency in each app. Then write the spec and replace the template rules, tests first. **Removing a game:** delete its folder, its registry lines and the two app dependencies; the architecture checks catch anything left behind. If a new game seems to need platform changes, stop and update this doc first.

**Each game is a package with two entry points:** `@playden/game-<id>` (rules: pure TypeScript, imported by the server) and `@playden/game-<id>/view` (React screens, imported only by the web app). The view entry exports the game screen and, if the host can change anything, a `Settings` view of any shape (D53).

**Machine-checked rules** (`checks/architecture.test.mjs`, part of `pnpm test`):

- a game never imports another game, an app, or anything outside its folder
- a game's rules import only `@playden/engine` and `zod`; never React, its own `view/`, or the test kit
- engine code and game rules never use `Date.now`, `new Date`, `Math.random`, `performance.now`, `fetch`, timers, `crypto` or storage
- every game has the standard files and tests, and its package is named `@playden/game-<id>`
- the server and web registries list exactly the games that have folders

**Game folder layout (same for every game)**

```
packages/games/<id>/
  package.json   @playden/game-<id>, entry points "." and "./view"
  index.ts       exports the definition and types (the rules entry point)
  config.ts      settings, numbers and the settings schema (timers, points, caps)
  types.ts       State, Move, View, Config types
  engine.ts      the GameDefinition (rules only, no I/O)
  scoring.ts     pure scoring functions (when scoring is more than a line)
  view/index.tsx the screen component (the "./view" entry point)
  tour.ts        learn-controls steps (v2)
  rules.md       60-second rules card
  tests/         Vitest tests, including describeGameContract
```

**Practices**

- **Small files, one job each.** Split any file past about 300 lines.
- **Pure engine code.** No `Date.now()`, `Math.random()`, network or storage inside a game engine; time and randomness come in as arguments.
- **Types first.** Strict TypeScript (`strict: true`, no `any`). Messages are validated at the server boundary with Zod.
- **Names say what things are.** `calculateSecondTeamPoints`, not `calc2`. Files named after their main export.
- **Comments only where the code can't explain itself:** a formula's source, a non-obvious rule, a workaround for a platform bug. No comments that restate code.
- **No magic numbers.** Every tunable number lives in the game's `config.ts`.
- **Few dependencies.** Add a package only when it replaces a lot of code; record why in the Decisions log.
- **Formatting is automatic:** Prettier + ESLint run on commit; nobody argues about style.
- **Errors are visible.** The server never crashes a room on a bad move; it rejects the move with a reason and logs it.

## Testing

Game rules are where bugs hurt most (five friends waiting mid-game), so engine tests are mandatory; everything else is tested lightly.

| Layer | Tool | What is tested | Required? |
| --- | --- | --- | --- |
| Game engines | Vitest | Every rule, scoring formula and edge case in the game's spec | Yes, before merge |
| Scoring functions | Vitest | Worked examples from the spec (e.g. 25 s vs 30 s gives 200 and 154) | Yes |
| Protocol | Vitest | Message schemas accept valid and reject invalid messages | Yes |
| Room object | Vitest + Wrangler test pool | Join, reconnect, host leaves, deadline alarms | Yes for platform changes |
| UI | Playwright, phone + desktop sizes | One smoke test per game: create room, join, play one round | From v2 |
| Manual | Two phones + one PC | Real game before every game night release | Yes |

**Rules**

- Each edge case listed in a game spec becomes one named test, e.g. `second team scores 0 when it never guesses`.
- Engine tests use fixed seeds and fixed times, so they never flake.
- A bug fix starts with a failing test that reproduces it.
- `pnpm test` must pass locally and in CI before anything merges.

## Deployment and environments

Pushing to `main` deploys to production automatically after tests pass. There are no per-PR preview deploys in v1 (D23).

| Environment | How it runs | Used for |
| --- | --- | --- |
| Local | `pnpm dev` (Vite proxying to Wrangler dev, D27) | Building and testing on your machine and on phones on the same Wi-Fi. Google sign-in works on `localhost` only; test players cover phones and multi-player testing (D48). A quick tunnel gives an https link to share, which voice needs (D71) |
| Production | One Cloudflare Worker (site + API + sockets) from `main` | Game nights |

**CI pipeline (GitHub Actions, on every push and pull request)**

1. Install with pnpm (cached).
2. Typecheck, lint, format check.
3. `pnpm test`.
4. Build web and server.
5. On `main` only: apply D1 migrations, then deploy the Worker (Wrangler), which ships the web build as its static assets. Both run with `--env production` (D39).

**Rules**

- Secrets (Cloudflare API token, Google OAuth keys, `ADMIN_EMAILS`) live in GitHub and Cloudflare secrets, never in the repo. Locally they go in `apps/server/.dev.vars` (gitignored); production Worker secrets are set with `wrangler secret put <NAME> --env production` (D39).
- Don't deploy during a live game night. Deploys restart room objects, which can drop games in progress.
- **Rollback:** revert the commit on `main`; CI redeploys the previous version in a few minutes. Cloudflare's dashboard can also roll back to the previous deployment instantly.
- Durable Object data changes need a migration entry in `wrangler.toml`; never rename an object class without one.

## Hosting, free-tier budget and costs

v1 costs ₹0. The limits to watch are Durable Object rows written and running time; with live moves and lean saves (D55) a normal game night uses about a tenth of them. If we outgrow them, the fix is Cloudflare's paid plan at about $5/month.

**Hosting**

- One Worker serves the web build as static assets, plus the API and WebSockets; Durable Objects and D1 on the same account.
- Free address to start: `<name>.<account>.workers.dev` for everything. Buy a domain only once the community sticks with it.
- GitHub Actions runs tests and deploys on every push to `main`. It does not host anything.

**Free-tier limits that matter** ([Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing), [Realtime pricing](https://developers.cloudflare.com/realtime/sfu/pricing), [RealtimeKit](https://www.cloudflare.com/products/realtime/))

| Limit | Free allowance | What uses it |
| --- | --- | --- |
| Durable Object requests | 100,000/day; 20 incoming WebSocket messages count as 1, outgoing are free; each alarm firing and connection is 1 | Every move, ping and connection |
| Durable Object duration | 13,000 GB-s/day | Rooms with open sockets; hibernation keeps idle rooms free |
| Durable Object rows written | 100,000/day | Every storage `put()` and every alarm booking |
| Durable Object rows read | 5,000,000/day | Storage reads; a room reads mainly when it wakes |
| Durable Object storage | 5 GB total | Tiny for us |
| RealtimeKit | 10,000 participant-min/month, then $0.0005/min audio-only | Voice (D69, D70) |
| Realtime SFU + TURN | 1,000 GB/month | Voice, only if we move to the raw SFU |

Over a free limit, Cloudflare fails the request instead of charging; limits reset daily at 00:00 UTC (05:30 IST).

**Budget per room-hour (8-player Sketch Battle, with D55).** About 50 rounds an hour, drawing half the time.

| Item | Per room-hour | Free daily limit | Room-hours a day |
| --- | --- | --- | --- |
| Requests (20,400 incoming messages ÷ 20, plus ~250 alarm firings and ~40 connections) | ~1,300 | 100,000 | ~77 |
| Rows written (~19 a round: word chosen, correct guesses, round end, phase changes, ~5 alarm bookings, Continue taps) | ~1,000 | 100,000 | ~100 |
| Rows read | a few hundred | 5,000,000 | thousands |
| Running time (awake through drawing) | ~250 GB-s | 13,000 GB-s | **~52, the first limit reached** |

| Night | Room-hours | Requests | Rows written | Running time |
| --- | --- | --- | --- | --- |
| Normal: 12 players, 2 rooms, 3 h | 6 | ~8% | ~6% | ~12% |
| Big: 40 players, 5 rooms, 3 h | 15 | ~20% | ~15% | ~29% |
| Peak target: 150 online, 18 rooms, 3 h | 54 | ~70% | ~54% | ~104% |

Normal and big nights fit easily. The peak target would need the paid plan (~$5/month). Without D55, each move cost 2 rows written (a full save and an alarm booking), so one Sketch Battle room-hour would write ~48,000 rows and the site would stop after about 2 room-hours a day. The rest of the site (pages, sign-in, `/api/me`, socket upgrades) is about 10 Worker requests per player per night. Check these numbers on the Cloudflare dashboard after the first game night.

**Where money may be needed**

| Item | When | Rough cost |
| --- | --- | --- |
| Cloudflare Workers paid plan | Regular game nights exceed free limits | ~$5/month |
| Voice beyond RealtimeKit's free minutes | Past 10,000 participant-min/month (e.g. 8 people in voice 2 h, 3 nights a week) | $0.0005/min over (~$15/month at 40,000 min); move to the raw SFU (free to 1,000 GB) if it passes ~$15–20/month |
| Domain | Optional, once the site sticks | ~₹500–1,200/year |
| Error tracking, uptime | Optional | Free tiers exist |

Realistic steady state: $0–7/month, well inside the $20/month budget.

## Game catalog and sub-doc index

Each game gets its own spec doc in `docs/games/` (rules, edge cases, scoring formulas, settings, UI flow, controls tour, tests), written in a fresh session so each one has full focus.

| Game | Version | Players | Voice | Spec doc |
| --- | --- | --- | --- | --- |
| Sketch Battle | v1 | 4–16, two teams | Players step out | [`docs/games/sketch-battle.md`](games/sketch-battle.md) |
| Flip 7 (`bust-or-bank`) | v2, next (D62) | 3–18 | Players step out | [`docs/games/bust-or-bank/bust-or-bank.md`](games/bust-or-bank/bust-or-bank.md) |
| Trio | v2, after Flip 7 (D62) | 3–6 | Players step out | To write |
| Skull | v2, after Trio (D66) | 3–6 | Players step out | To write |
| Just One | v2, after Skull (D66) | 3–12, co-op | Players step out | To write |
| Love Letter | v2, after Just One (D66) | 2–6 | Players step out | To write |
| Fake Artist | v2, after Love Letter (D66) | 5–10 | Players step out | To write |
| Vegas | v2, after Skull (D69) | 2–5 | Players step out | To write |
| No Thanks! | Backup (D69) | 3–7 | Players step out | To write |
| Codenames | v2, after voice (D69) | 4–16, two teams | Built on it | To write |
| Secret Hitler | v2, after voice (D69) | 5–10 | Built on it | To write |
| Wavelength | v2, after voice (D69) | 2–12 | Built on it | To write |

Voice (D72): *Players step out* means seated players leave the room's call while the game runs (spectators keep talking); *Built on it* means the game keeps everyone in the call (`voice: "room"`) with its own mute rules. Each game's rules, settings and decisions are in its spec (D57). Sketch Battle's mechanics copy drawbattle.io; its name, look and words are ours (D17).

## Agent playbook

Any model (Claude, an open-source model, a human) follows the same loop, so work stays consistent no matter who picks it up.

**Task file format (`docs/tasks/NNN-<slug>.md`)**

```md
# 012 — Sketch Battle: second-team scoring
Phase: 4 (Sketch Battle v1)
Depends on: 010, 011
Touches: packages/games/sketch-battle/scoring.ts, tests/scoring.test.ts
Spec: docs/games/sketch-battle.md#round-points

## Steps
1. ...
2. ...

## Done when
- [ ] tests for every worked example in the spec pass
- [ ] pnpm typecheck, lint, test pass
```

**The loop, every task**

1. Read `AGENTS.md`, the Decisions log and the task file. Read the game spec if the task names one.
2. Check the task's dependencies are done. If not, stop and say so.
3. Touch only the files listed under "Touches". Needing another file is fine if small; say which and why in the summary.
4. Write or update tests first for any rule or formula, then the code.
5. Run `pnpm typecheck && pnpm lint && pnpm test`. Fix until all pass.
6. Tick the task's "Done when" boxes; write a 3–5 line summary of what changed.
7. Hand the work to the owner to test (what to try and where). Commit once they confirm, message `[ADD] second-team scoring` (D28). Pure docs can be committed when done.

**Guardrails**

- Don't change behaviour the spec doesn't ask for. Spot a problem in the spec? Note it in the summary; don't silently "fix" it.
- Don't edit another game's folder or the platform from a game task.
- Don't add dependencies, rename packages or restructure folders unless the task says so.
- Don't remove or weaken a test to make it pass.
- Unsure between two approaches: pick the simpler one and note it.
- Never commit secrets or put them in code.

## Build phases and next steps

Work happens in focused sessions, one doc or one build step per session, so each gets full context.

1. **Planning:** this doc (done).
2. **Setup:** monorepo, Google sign-in + approval queue + admin page, one Room object, Worker deploy via GitHub Actions; a deployed "hello room" where two phones on different networks see each other join. Plan: `docs/plans/02-setup.md`. Then write the Sketch Battle spec (D21).
3. **Game platform:** dev test-player sign-in, seeded randomness, game registry with the dev-only Tap Race, rooms that run games, teams and spectators, away seats. Plan: `docs/plans/03-game-platform.md`. Caps, kill switch, live room list, ban kicks from live rooms and PWA move to "Platform extras" before the first full community release.
4. **Sketch Battle v1:** plan `docs/plans/04-sketch-battle.md`. Platform tasks first (019b live moves and lean saves, D55; 019c presence, D56), then five game phases (D43), each playable on its own: core round, full match, showdown, settings, polish. Engine + tests from the spec first in each, then the UI. The step-by-step checklist is at the end of the spec.
5. **Chat and quick games (D62, D63):** room and game chat (038) and Flip 7 (done).
6. **Game night 1:** Tap Race, Sketch Battle and Flip 7 with 8–12 people, on a WhatsApp call; collect feedback; tune `config.ts`.
7. **Voice (D69, D70):** RealtimeKit, one opt-in voice call per room with game mute rules, player controls, phone testing; plan first.
8. **More games (D66, D69):** Trio, Skull, Vegas, Just One, Love Letter, Fake Artist, and the voice games Codenames, Secret Hitler and Wavelength, picked by what game nights ask for; each spec first.
9. **v2 extras:** learn controls tour, admin caps + kill switch.
10. **v3:** stats and leaderboards.

**Success check after 3–4 weeks:** do people come back for game night without being pushed? If yes, keep adding games by demand. If no, stop and keep what we learned.

**Open questions**

- Who besides the owner will be an admin?
