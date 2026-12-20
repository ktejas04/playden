# Voice chat — analysis, decisions and tradeoffs

Status: agreed with the owner on 2026-11-30 (D69); price, call model and muting updated 2026-12-11 (D70). This doc records why voice comes next, why it runs on Cloudflare RealtimeKit, how rooms and games use it, and what was weighed. `docs/PROJECT.md` (Decisions log and the Voice chat section) stays the source of truth; the voice plan in `docs/plans/` comes next.

## 1. Summary

Voice chat is the next thing PlayDen builds, on Cloudflare RealtimeKit instead of the raw Realtime SFU the plan first chose (D69, changes D11 and D66). No infrastructure moves: RealtimeKit runs on the same Cloudflare network, and the Worker only hands out tokens.

- **Why voice now:** it is the biggest unknown left, three planned games (Codenames, Secret Hitler, Wavelength) are built on it, and in-app voice makes PlayDen one place to go instead of the game site plus a WhatsApp call.
- **Why RealtimeKit:** the raw SFU knows only connections and audio streams, so rooms, joins, reconnects and mute state would all be ours to write. RealtimeKit's SDK gives those out of the box. Every account gets 10,000 participant-minutes a month free, then $0.0005/min for audio-only (D70): 7–8 people, 1 h, 3 nights a week is about 6,000 minutes, $0.
- **How it's used (D70):** one opt-in voice call per room. People tap "Join voice" to talk in the lobby, pick games and chat through games; the running game only mutes people by phase. No separate game channel.
- **Fallback:** if the bill passes about $15–20 a month (roughly 40,000 minutes), move the connection layer to the raw SFU, which stays free up to 1,000 GB a month.
- **Meanwhile:** game night 1 runs on Tap Race, Sketch Battle and Flip 7 with a WhatsApp call; more games follow voice, picked by what game nights ask for.

## 2. Background: the plan before D69

Voice was planned for v2, after a run of quick no-voice games.

| Decision | What it said |
| --- | --- |
| D4 | Everything on Cloudflare's free tier: one Worker, Durable Objects, D1, Realtime SFU |
| D11 | Voice in v2 on Cloudflare's raw Realtime SFU (not RealtimeKit), with muting rules set per game phase |
| D62 | Flip 7 and Trio before Codenames and Secret Hitler, because they need no timers, live moves or voice |
| D63 | Chat in two levels: a room channel for everyone, and a game channel for seated players while a game runs |
| D66 | More quick no-voice games after Trio (Skull, Just One, Love Letter, Fake Artist, No Thanks!), then voice, Codenames, Secret Hitler |

D11 picked the raw SFU because its first 1,000 GB a month are free, and RealtimeKit was believed to have no free tier. The voice section planned a small connection layer written by us, with the Room object passing the setup messages. By the time voice came up, Sketch Battle and Flip 7 were live and Trio was next.

## 3. Which games need voice

Games where discussion is part of play are built with voice. In every other game the room's voice call simply carries on, except where talking would give the answer away; there the game mutes everyone for that phase (D70). The table covers the games planned for the next 2–3 months.

| Group | Games | Why | What the game does to the room call |
| --- | --- | --- | --- |
| Built on voice | Codenames, Secret Hitler, Wavelength, Chameleon | Team talk, accusations or debate are the game | Mutes chosen players by phase: Codenames spymasters while their team guesses; Secret Hitler executed players for the rest of the game, President and Chancellor during the policy step; Wavelength psychic while the team places the dial; Chameleon optionally lets only the current player speak in the clue round |
| Talk gives the answer away | Sketch Battle, Skribbl, Just One | Guesses race against each other, or clue givers must not confer | Mutes everyone while a round (Sketch Battle, Skribbl) or the clue phase (Just One) is live |
| Better with talk | Coup, Saboteur, Pandemic, Skull, Fake Artist | Bluffing, accusations or co-op planning happen around structured moves | Nothing; the call carries on |
| Talk not needed | Flip 7, Trio, Vegas, No Thanks!, Love Letter, Splendor, Jaipur, Exploding Kittens | Moves are taps, bids or cards | Nothing; the call carries on |

Moves stay structured in every game (clues, bids and votes are moves, not speech), so a game never depends on voice to be played; it depends on voice to be fun.

**Rejected: Codenames on text chat before voice.** D63's game chat supports one channel per team, so teams could discuss in text and the spymaster could be blocked while their team guesses. The owner wants Codenames played with voice.

## 4. Voice now or more games first

Voice goes first. The quick games have simple mechanics and can be built at any point; voice is the hard part that three games wait on.

| | Voice first | Games first |
| --- | --- | --- |
| For | Biggest unknown tackled early; unlocks Codenames, Secret Hitler, Wavelength; one place for game night instead of site plus WhatsApp | New content every few days; the no-voice games don't need voice at all |
| Against | Under the raw SFU plan, weeks with nothing new for players; phone testing is slow | Voice keeps slipping; the best-known games wait |
| Mitigation | RealtimeKit shrinks the job; game night 1 runs now with a WhatsApp call | — |

An alternative was holding game night 1 first and asking players whether they want in-app voice before building it. The owner chose voice now, as useful in the long run.

## 5. Concepts

| Term | Meaning |
| --- | --- |
| WebRTC | The browser's built-in technology for live audio and video; every option below uses it |
| Peer-to-peer (mesh) | Every phone sends its audio to every other phone; with 10 players each uploads 9 streams, so it breaks down past about 6 people on mobile data |
| SFU (selective forwarding unit) | A server in the middle: each phone uploads one stream and the SFU forwards it to the others. "Selective" means it can choose who hears whom, which per-phase muting builds on. Discord, Meet and Zoom work this way |
| MCU | A server that mixes everyone into one stream; costly and outdated, not considered |
| STUN | Tells a phone its public address so connections can be set up; Cloudflare's is free |
| TURN | Relays the audio when a network blocks a direct connection, common on Indian mobile networks |
| Signalling | The setup messages exchanged before audio flows ("here is my audio", "send me theirs"); WebRTC doesn't carry them, something else must |
| Session, track | The raw SFU's building blocks: one session per phone's connection, one track per audio stream |
| Participant-minute | One person in voice for one minute; how RealtimeKit, LiveKit, Daily and Agora bill |

## 6. Why the raw SFU is hard, and why Cloudflare is not a blocker

The raw SFU knows nothing about rooms. It only knows sessions and tracks, so PlayDen would write all of this itself:

- When someone joins, tell every other phone to subscribe to their track, and subscribe the new phone to everyone else's.
- When someone leaves, drops or reconnects, redo that setup for everyone.
- Mute state, speaking indicators, and recovery when a phone switches from Wi-Fi to mobile data.

Managed services (RealtimeKit, LiveKit, Daily, Agora) give all of that as an SDK. What is left for PlayDen is the game's mute rules, the controls, and phone testing.

**No migration is needed.** Every voice service works the same way: the server creates a room and hands each player a token, and browsers connect to the voice service directly. The Worker can do that with any provider, so the rest of the app stays where it is.

```
+---------------------------+     WebSocket: game, chat, token     +-------------------------------+
| Phones (browser)          | <----------------------------------> | PlayDen Worker + Room object  |
|  game screens and chat    |                                      |  rooms, games, chat           |
|  RealtimeKit SDK:         |                                      |  one voice meeting per room   |
|  mic, mute, push-to-talk, |                                      |  game mute rules per phase    |
|  speaking indicators      |                                      +-------------------------------+
|                           |                                                      |
|                           |                                 server API: create meeting,
|                           |                                 add participant, get token
|                           |                                                      v
|                           |          audio, both ways           +-------------------------------+
|                           | <----------------------------------> | Cloudflare RealtimeKit        |
+---------------------------+                                      |  SFU, TURN, rooms, reconnects,|
                                                                   |  mute, roles                  |
                                                                   +-------------------------------+
```

Game traffic and voice tokens go over the existing WebSocket; audio never passes through the Worker. If usage outgrows RealtimeKit's free minutes, the raw SFU replaces it and the Room object takes over the signalling.

## 7. Voice providers compared

RealtimeKit gives the most for the least work while staying on Cloudflare; the raw SFU is cheapest at scale. Cloudflare figures are from its pricing pages, read 2026-12-11; the others from pricing pages and third-party summaries checked in November 2026 (LiveKit's from third parties only).

| Option | Free allowance | After that | Work for PlayDen | Notes |
| --- | --- | --- | --- | --- |
| Cloudflare RealtimeKit (chosen) | 10,000 participant-min/month, every account | $0.0005/min audio-only ($0.002/min audio and video) | Low: SDK with rooms, mute, speaking indicators | Same Cloudflare SFU and TURN underneath; roles (presets) control who may speak or mute others; an audio-only (Voice) preset |
| Cloudflare raw SFU (fallback) | 1,000 GB/month egress, shared with TURN; ingress free | $0.05/GB | High: rooms and connection layer written by us | Cheapest at scale; the Room object could enforce mute on the server |
| LiveKit Cloud | About 5,000 participant-min/month | Plans from $50/month | Low | Open source, so it could be self-hosted later |
| Daily | 10,000 participant-min/month | Audio about $0.001/min | Low | Simple and mature |
| Agora | 10,000 min/month advertised | $0.99 per 1,000 min | Low | Large in India; heavier SDK; newer docs suggest the free allowance has changed |

## 8. Usage and cost

Billed per participant-minute: one person connected for one minute. Cloudflare's page doesn't say whether muted or listen-only people count, so assume they do. Audio-only is set by the preset's Meeting Type, so every PlayDen preset is audio-only. The budget is $20 a month for the whole site.

| Usage | Participant-minutes a month | RealtimeKit (audio-only) | Raw SFU |
| --- | --- | --- | --- |
| 7–8 people, 1 h, 3 nights a week | about 5,500–6,200 | $0 | $0 |
| Weekly night: 12 people, 3 h | about 9,300 | $0 | $0 |
| 8 people, 2 h, 3 nights a week | about 12,500 | about $1.25 | $0 |
| Heavy: about 30 people in voice several nights a week | about 40,000 | about $15 | $0 |

Free up to about 95 minutes a night for 8 people, 3 nights a week. Raw SFU traffic stays far below its 1,000 GB free allowance at all of these (see the deep dive for per-hour figures).

## 9. Decisions (D69)

| Decision | Detail |
| --- | --- |
| Voice is next | Before Trio and the other quick games |
| Provider | Cloudflare RealtimeKit; the raw SFU is the fallback past the free allowance |
| Infrastructure | Stays on Cloudflare; nothing migrates |
| Games built with voice | Codenames, Secret Hitler, Wavelength |
| Game night 1 | Now, on Tap Race, Sketch Battle and Flip 7, with a WhatsApp call |
| Order after voice | Trio, Skull, Vegas, Just One, Love Letter, Fake Artist and the voice games, picked by what game nights ask for |
| Catalog | Vegas added; No Thanks! moved to backups |

**D72 (2026-12-11), changes D70**

| Decision | Detail |
| --- | --- |
| Auto-join, muted | Entering a room joins its call muted; the mic icon unmutes; the browser asks for the microphone at the first unmute; Leave voice keeps someone out until Join voice |
| No-voice games | Seated players step out at Start and come back, muted, only when they leave the game or the room goes idle; spectators and others keep talking. Voice games declare `voice: "room"` |
| Meeting | Made on the first join (about a second after the room opens); marked inactive when the room closes, so old tokens can't rejoin. Idle meetings cost nothing and can't be deleted |

**D70 (2026-12-11)**

| Decision | Detail |
| --- | --- |
| Price | RealtimeKit is billed now, not a free beta: 10,000 participant-min/month free, then $0.0005/min audio-only; every preset audio-only |
| One call per room | One RealtimeKit meeting per room; nobody connects until they tap "Join voice"; they stay until "Leave", across games |
| No game channel | The running game only decides who may speak per phase (`voice` in the contract); spectators may not speak while a game runs |
| Muting | Server mute plus a disabled unmute button (soft); a listen-only preset is the hard block, applied with a rejoin, only if needed |
| Second meeting | Only for groups that must not hear each other (team-private, Mafia night, spectators talking during a game); none planned |

Updated in `docs/PROJECT.md` for D69: the D69 row; D11 marked as changed; the Voice chat section; the scope table, architecture diagram, tech stack, free-tier limits and money tables; the game catalog; the build phases.

## 10. Tradeoffs and risks

The main risks are phone quirks and soft muting; cost stays small, and the fallback to the raw SFU bounds it.

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Usage grows past the free minutes | Costs rise ($15 at 40,000 min) | Watch usage on the Cloudflare dashboard; move to the raw SFU, free to 1,000 GB, past about $15–20 a month |
| Server mute is soft: RealtimeKit lets a muted player unmute if their preset allows audio (`allow_unmute` is ignored) | A player could ignore a game's mute | PlayDen disables the unmute button until the phase ends; a listen-only preset (rejoin) is the hard block if anyone abuses it |
| Phone quirks: iOS Safari plays audio only after a tap, Bluetooth earbuds switch audio routes, switching apps or networks drops the call | Voice fails for some players | Same with every provider; test on Android and iPhone, on Wi-Fi and mobile data |
| Tied to RealtimeKit's SDK | Switching later means rewriting the voice layer | Keep the voice code behind one small module so the raw SFU or another provider can replace it |
| No new games while voice is built | Game nights get repetitive | Game night 1 runs now; Trio is a quick break if voice drags |

Tradeoff accepted: paying per minute later, if usage grows, in exchange for weeks less work now.

## 11. Open questions and next steps

- [ ] Write the voice plan in `docs/plans/` and its tasks.
- [x] Check whether the server can change who may speak mid-meeting: it can mute (`active-session/mute`, `mute-all`), but the player can unmute themselves if their preset allows audio (D70).
- [ ] On a phone: what a server-muted player sees, and whether a preset change reaches someone already connected.
- [x] Confirm RealtimeKit's audio-only rate: $0.0005/min after 10,000 free; the pricing page mentions no beta (D70).
- [ ] Confirm Vegas joining the quick games and No Thanks! moving to backups.
- [ ] Hold game night 1 on Sketch Battle and Flip 7 with a WhatsApp call.
- [ ] After the first voice nights, check participant-minutes on the Cloudflare dashboard.

## 12. Sources

Cloudflare pages were read directly on 2026-12-11; the others are mostly from web search results, so check them before relying on exact figures.

- [Cloudflare Realtime SFU pricing](https://developers.cloudflare.com/realtime/sfu/pricing)
- [Cloudflare TURN FAQ](https://developers.cloudflare.com/realtime/turn/faq/)
- [Cloudflare Realtime overview](https://developers.cloudflare.com/realtime/)
- [Cloudflare RealtimeKit product page](https://www.cloudflare.com/products/realtime/)
- [RealtimeKit presets](https://developers.cloudflare.com/realtime/realtimekit/concepts/preset)
- [RealtimeKit: manage other participants](https://developers.cloudflare.com/realtime/realtimekit/core/manage-other-participants-in-a-session)
- [RealtimeKit audio calls](https://developers.cloudflare.com/realtime/realtimekit/audio-calls/)
- [RealtimeKit pricing](https://developers.cloudflare.com/realtime/realtimekit/pricing/)
- [RealtimeKit participants](https://developers.cloudflare.com/realtime/realtimekit/concepts/participant/)
- [RealtimeKit API: mute participants](https://developers.cloudflare.com/api/realtime/kit/meetings/active/methods/mute/)
- [RealtimeKit API: mute all](https://developers.cloudflare.com/api/realtime/kit/meetings/active/methods/mute-all/)
- [RealtimeKit API: edit preset](https://developers.cloudflare.com/api/realtime/kit/presets/methods/edit/)
- [Cloudflare media services comparison (2026)](https://www.cipher.co.th/en/blogs/cloudflare-realtime-media-services/)
- [LiveKit pricing breakdown](https://micdrop.dev/blog/livekit-pricing)
- [LiveKit vs Agora cost analysis](https://www.forasoft.com/blog/article/livekit-vs-agora-cost-analysis)
- [Daily pricing](https://www.daily.co/pricing/video-sdk/)
- [Agora voice pricing](https://agora.io/en/pricing/voice-calling)
- [Agora voice pricing docs](https://docs.agora.io/en/realtime-media/voice/reference/pricing.md)
