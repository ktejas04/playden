# PlayDen

A private, invite-only website where our WhatsApp community plays party and board games together, on a phone or a PC, for free.

This file explains the project in plain language. The technical design (every decision, the architecture, code rules and build phases) lives in [`docs/PROJECT.md`](docs/PROJECT.md).

## Why it exists

We used to jump between six different game sites, and Board Game Arena puts the good games behind a paywall. PlayDen puts our games in one place, with our own rules, and costs nothing to run at our size.

## What it does

- **Sign in with Google.** New members pick a display name and say who invited them. An admin approves them before they can play, so a forwarded link is useless to strangers.
- **Rooms.** Anyone approved can create a room and share its 4-letter code or link (`/r/ABCD`) in WhatsApp. Others tap the link and they're in.
- **Games.** v1 has one game, **Sketch Battle**: two teams draw the same word at once and race their teammates to guess it. More games (Codenames, Secret Hitler, then Trio and Flip 7) come later.
- **Phones first.** Every screen works one-handed in portrait. If your phone locks or drops signal, reopening the page puts you back in your seat.

## How it works

- **One server is the referee.** Your phone only shows the game; the server holds the real state, checks every move and sends each player only what they're allowed to see. You can't peek at the other team's drawing, and you can't fake a fast guess.
- **One room = one small server process.** Each room runs in its own Cloudflare Durable Object, which keeps everyone's live connection and the game's timers.
- **Games are plugins.** Each game is one folder with its rules, scoring and screens. Adding a game never touches another game.
- **Settings, not code.** Timers and points live in each game's settings file, so we can tune them after a game night.
- **Free hosting.** Everything runs on Cloudflare's free tier. If we outgrow it, the paid plan is about $5 a month.

## Status

Phase 2 (Setup) is in progress. See [`docs/plans/02-setup.md`](docs/plans/02-setup.md).

## Folder guide

| Path | What it holds |
| --- | --- |
| `apps/web` | The website people see (React) |
| `apps/server` | The Cloudflare Worker: sign-in, API, rooms |
| `packages/` | Shared code: game contract, message types, UI pieces, one folder per game |
| `docs/PROJECT.md` | Technical design: decisions, architecture, practices, phases |
| `docs/games/` | One rules spec per game |
| `docs/plans/` | One plan per build phase |
| `docs/tasks/` | Small numbered build tasks |
| `docs/explanations/` | Plain-language notes on how each part works |
| `AGENTS.md` | Rules every AI agent follows |

## Running locally

Needs Node 20+ and pnpm. In PowerShell, from `D:\Projects\PlayDen`:

```powershell
pnpm start
```

That one command installs packages, creates `apps/server/.dev.vars` from the example if it's missing (and warns about empty values), builds the web app once if needed, applies any new database migrations to the local database, and starts the site. Every step is safe to repeat and never deletes local data. Stop it with Ctrl+C.

Open http://localhost:5173. The site runs on Vite and forwards `/api` and `/auth` to the local Worker on port 8787, so both share one address, as in production. Everything runs on your machine: the Worker, rooms and the database (in `apps/server/.wrangler`), with secrets from `.dev.vars`. Nothing local touches production.

### Testing on phones and with several players

Google sign-in only works on `localhost`, so local testing uses **test players** instead. Add `DEV_LOGIN=true` to `apps/server/.dev.vars` and restart. The sign-in screen then shows a "Test player" card: tap a name (Asha, Ben, …) or type one, and you're an approved member. It only works on this computer and your home network, never in production.

- **On a phone:** connect it to the same Wi-Fi as the PC and open `http://<pc-ip>:5173` (Vite prints it under "Network" when it starts). If the phone says the site can't be reached, Windows Firewall is blocking Node on your private Wi-Fi. Allow just this port, on private networks only, from an **administrator** PowerShell:

  ```powershell
  New-NetFirewallRule -DisplayName "PlayDen dev server (5173, private Wi-Fi)" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 5173 -Profile Private -Program "C:\Program Files\nodejs\node.exe"
  ```

  Undo it any time with `Remove-NetFirewallRule -DisplayName "PlayDen dev server (5173, private Wi-Fi)"`.

  If another browser on the phone loads the page but Chrome shows `ERR_TOO_MANY_RETRIES`, it's Chrome, not the network: try a Chrome incognito tab, clear the site's data, or turn off Settings → Privacy and security → Always use secure connections. Or just test in another browser (Brave works). For the closest-to-production check, the USB route also works: `chrome://inspect/#devices` → Port forwarding `5173` → `localhost:5173`, then open `http://localhost:5173` on the phone.
- **Several players on one PC:** each address keeps its own sign-in, so `http://localhost:5173`, `http://127.0.0.1:5173` and `http://<pc-ip>:5173` can be three different players. Private windows add more.
- **Admin as a test player:** add the test player's email, e.g. `asha@dev.playden.invalid`, to `ADMIN_EMAILS` in `.dev.vars`.

### Testing voice, and a link to share (D71)

Browsers only allow the microphone on `https://` or `localhost`, so a phone on `http://<pc-ip>:5173` can play but not join voice. A Cloudflare quick tunnel gives the local site an https link that works from any network:

1. In `apps/server/.dev.vars`: `DEV_LOGIN=true`, a `DEV_TUNNEL_KEY` (any long random string, e.g. from `openssl rand -hex 16`), and the RealtimeKit values `REALTIMEKIT_ACCOUNT_ID`, `REALTIMEKIT_APP_ID`, `REALTIMEKIT_API_TOKEN` (the token needs Account → Realtime → Admin). The RealtimeKit app needs an audio-only preset named `player`.
2. `pnpm dev`, then in another terminal `cloudflared tunnel --url http://localhost:5173` (`brew install cloudflared` once). It prints `https://<random>.trycloudflare.com`.
3. Share `https://<random>.trycloudflare.com/?tunnel=<DEV_TUNNEL_KEY>`. Without the key the test-player sign-in isn't there, so a stranger who finds the link can't get in. The link dies when you stop the tunnel; each run gets a new one.

Voice uses the real RealtimeKit even locally (only the Worker runs on your machine), so test calls count towards its 10,000 free minutes a month.

Before pushing: `pnpm check` runs typecheck, lint, format check and tests in one go. `pnpm dev` alone starts the site without the setup steps.

## Deploying

Every push to `main` runs the checks on GitHub; once Cloudflare is set up it also deploys. One-time setup, done by the owner:

**Google sign-in**

1. Google Cloud Console → new project "PlayDen" → APIs & Services → OAuth consent screen: External, app name PlayDen, scopes `openid`, `email`, `profile` only → Publish app.
2. Credentials → Create OAuth client ID → Web application. Authorised redirect URIs: `http://localhost:5173/auth/callback` and `https://playden.<your-subdomain>.workers.dev/auth/callback`.
3. Put the client ID and secret, and the admin email(s), in `apps/server/.dev.vars` for local use.

**Cloudflare**

1. Create a free account and pick a `workers.dev` subdomain.
2. In `D:\Projects\PlayDen`: `pnpm --filter @playden/server exec wrangler login`, then `pnpm --filter @playden/server exec wrangler d1 create playden`. Put the printed `database_id` under `[env.production]` in `apps/server/wrangler.toml` (the top-level id is the local placeholder; leave it).
3. Worker secrets, one at a time: `pnpm --filter @playden/server exec wrangler secret put GOOGLE_CLIENT_ID --env production` (then `GOOGLE_CLIENT_SECRET`, `ADMIN_EMAILS`, and for voice `REALTIMEKIT_ACCOUNT_ID`, `REALTIMEKIT_APP_ID`, `REALTIMEKIT_API_TOKEN`). These are the production values; local ones stay in `.dev.vars`.

**GitHub** (repo → Settings → Secrets and variables → Actions)

1. Secret `CLOUDFLARE_API_TOKEN`: Cloudflare → My Profile → API Tokens → "Edit Cloudflare Workers" template, plus D1 Edit.
2. Variable `CLOUDFLARE_ACCOUNT_ID`: from the Cloudflare dashboard. Deploys stay off until this is set.

Production commands always need `--env production`; the scripts `pnpm --filter @playden/server db:migrate:remote` and `... run deploy` include it. Without it, a remote command hits the placeholder database and fails.

Don't push to `main` during a live game night: a deploy restarts rooms.
