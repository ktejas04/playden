# Voice Module — Architecture Deep Dive, Tradeoffs & Scale Math

Companion to [`docs/design/voice.md`](voice.md) and `docs/PROJECT.md` (D69, D70). Captures the full system-design research, Cloudflare Free-tier analysis, verified pricing, iOS/Android WebRTC failure modes, and the 3-layer boundary that keeps PlayDen free to swap transports later.

---

## 1. Plain-English Fundamentals: How Live Audio Works

Normal web traffic (pages, APIs, game moves) uses **TCP**: packets are numbered, and if one gets lost, the receiver pauses and waits for it to be re-sent. That breaks live voice—waiting half a second for one lost syllable freezes the conversation.

Live voice works differently:

1. **Capture:** The microphone slices sound into tiny chunks—one every **20 ms** (50 packets/sec).
2. **Compress (Opus codec):** Human speech is compressed to ~**24–32 kbps** (~3–4 KB/s). Opus supports **DTX (Discontinuous Transmission)**: silence sends only tiny keep-alive packets instead of full audio.
3. **Send via UDP:** Fire-and-forget packets. If one 20 ms packet drops, the receiver smooths over the blip and moves on.
4. **Jitter Buffer:** Packets arrive at uneven intervals (e.g. 38 ms, 65 ms, 42 ms). The receiving phone buffers ~40–80 ms to re-order and play smoothly. Too small = choppy audio; too large = noticeable lag.

### What WebRTC Is (and What the Browser Already Does)
**WebRTC** is not a server or vendor—it is a real-time engine built into every browser (Chrome, Safari, Firefox, Edge). Every voice option below uses WebRTC under the hood for:
- Microphone capture (`getUserMedia`)
- Hardware **Acoustic Echo Cancellation (AEC)**, noise suppression, and auto-gain control
- Opus encoding/decoding, mandatory encryption, UDP transport, and jitter buffering

### Why Networks Still Make Voice Hard
Phones sit behind home Wi-Fi routers or carrier **NAT** without public IP addresses. Setting up WebRTC requires:
- **Signaling:** Your own server (e.g. PlayDen's Room WebSocket) exchanges small setup text messages (**SDP** offers/answers) before audio flows.
- **STUN:** A lightweight mirror server that tells a phone its public IP/port (free and unlimited on Cloudflare).
- **TURN:** A relay server used when strict corporate/mobile carrier firewalls block direct connections (~15–20% of mobile calls). Because TURN carries actual audio bytes, it costs egress bandwidth.

### Group Call Topologies (10–12 Players)
- **Peer-to-Peer Mesh (P2P):** Every phone uploads directly to every other phone (`N × (N - 1) / 2` connections). At 12 players, each phone uploads 11 streams simultaneously—breaks down past ~5–6 players on mobile data, and server-side muting is impossible.
- **SFU (Selective Forwarding Unit):** Each phone uploads **1** audio stream to a server in the middle; the server copies and forwards it to listeners without re-encoding. Used by Google Meet, Zoom, Discord, and WhatsApp group calls. "Selective" means the server decides *who hears whom*.
- **MCU (Multipoint Control Unit):** Server decodes and mixes all voices into one stream. High CPU cost, higher latency, loses per-player volume sliders. Not used here.

### Why Native Apps (WhatsApp/Zoom) Feel Easier Than Web Tabs
Native apps get VIP OS privileges (`AVAudioSession` on iOS, `AudioManager` on Android) to stay alive on locked screens and switch cleanly between speakerphone and Bluetooth earbuds. Web apps live in a browser sandbox—Google Meet stays smooth on the web only because a large team maintains browser-specific workarounds across Chrome and Safari releases.

---

## 2. Practical Options Compared

| Option | How It Works | Free Allowance | Paid Rate | Server-Enforced Game Rules | Mobile WebRTC Maintenance |
| --- | --- | --- | --- | --- | --- |
| **WebRTC P2P Mesh** | Direct browser-to-browser (+ TURN) | 1,000 GB TURN/mo | $0.05/GB | Impossible | You own all of it (unusable >6p) |
| **Cloudflare RealtimeKit** *(chosen for now)* | Managed Dyte-based SDK on Cloudflare's SFU + TURN | **10,000 participant-mins/mo** | **$0.0005/min** audio-only ($0.002/min audio+video) | Soft: server can mute (`active-session/mute`, `mute-all`), but the player can unmute if their preset allows audio; hard block is a listen-only preset (needs a rejoin); separate meetings for isolated groups | **Handled by Cloudflare's SDK team** |
| **Cloudflare Realtime SFU** *(in-house fallback)* | Raw Cloudflare SFU + TURN (`sessions`, `tracks/new`, `tracks/close`, `renegotiate`) | **1,000 GB/mo egress** (shared SFU+TURN; ingress free) | **$0.05/GB** | **100% server-authoritative** (`tracks/close` + pull lists on 1 persistent connection; <200 ms channel switches) | **You own and test all browser/OS quirks** |
| **LiveKit Cloud** | Third-party managed open-source SFU | 5,000 mins/mo + 50 GB | Jumps to **$50/mo** Ship tier | 100% server-enforced (`MutePublishedTrack`, `UpdateSubscriptions`) | Best-in-class SDK |
| **Self-Hosted LiveKit** | Open-source Go binary + TURN on your own VPS | Oracle Free ARM, or ~$4.50/mo VPS (20 TB) | Flat VPS cost | 100% server-enforced | Best-in-class SDK, **but adds a VPS outside Cloudflare (breaks D4)** |
| **Daily.co** | Third-party managed WebRTC SDK | 10,000 mins/mo | $0.00099/min audio-only | Server REST/token controls | Mature SDK, extra vendor |

> **Pricing correction vs earlier notes:** Cloudflare RealtimeKit bills **Audio-Only** meetings at **$0.0005/min** (4× cheaper than the $0.002/min Audio/Video rate), determined by the preset's `meeting_type`. Always configure an **Audio-Only** preset from Day 1. Confirmed on Cloudflare's [pricing page](https://developers.cloudflare.com/realtime/realtimekit/pricing/) on 2026-12-11: 10,000 free minutes a month for every account, then these rates; the page mentions no beta, and doesn't define whether muted or listen-only participants count (assume they do).

---

## 3. Scale Math: RealtimeKit vs. Raw SFU

Assumptions:
- **RealtimeKit (Audio-Only):** Every connected player counts 1 participant-minute per minute (even while muted). First 10,000 mins/month free, then `$0.0005/min`.
- **Raw SFU:** 1 Opus voice stream (32 kbps) = **14.4 MB/hour**. With silence suppression (DTX), roughly ~1.5–2 people make sound at once, forwarded to $(N - 1)$ listeners ≈ **~0.20 GB per 10-player room-hour** (~0.30 GB/hr at 12 players; absolute worst-case with zero DTX is ~1.9 GB/hr at 12 players). First **1,000 GB/month** is free.

| Stage | Scenario | Voice Mins / Mo | RealtimeKit Cost / Mo | Raw SFU Egress / Mo | Raw SFU Cost / Mo |
| --- | --- | --- | --- | --- | --- |
| **0. Current plan (D70)** | 3 nights/wk · 7–8p · 1h | 5,460–6,240 | **$0** (55–62% of free) | ~1.5–2 GB | **$0** (0.2% of free) |
| **1. Launch** | 1 night/wk · 8p · 1.5h | 2,880 | **$0** (29% of free) | ~0.9 GB | **$0** (0.1% of free) |
| **2. Healthy** | 2 nights/wk · 10p · 1.5h | 7,650 | **$0** (77% of free) | ~2.6 GB | **$0** (0.3% of free) |
| **3. Active** | 3 nights/wk · 10p · 2h | 15,600 | **$2.80** (~₹240) | ~5.2 GB | **$0** (0.5% of free) |
| **4. Daily 1 room** | Every night · 10p · 2h | 36,000 | **$13.00** (~₹1,100) | ~12 GB | **$0** (1.2% of free) |
| **5. Daily heavy** | Every night · 11–12p · 2.25–2.5h | 45,000–54,000 | **$17.50–$22.00** | ~18–22 GB (worst-case 142 GB) | **$0** |
| **6. Multi-room** | 3 nights/wk · 3 rooms × 10p · 2h | 46,800 | **$18.40** (~₹1,550) | ~15.6 GB | **$0** (1.6% of free) |
| **7. Big community** | 4 nights/wk · 5 rooms × 10p · 2.5h | 127,500 | **$58.75** (~₹5,000) | ~42.5 GB | **$0** (4.3% of free) |
| **8. `PROJECT.md` Peak** | 4 nights/wk · 18 rooms (150 online) · 2.5h | 382,500 | **$186.25** (~₹15,800) | ~122 GB | **$0** (12.2% of free) |

*Note: Stage 8 also exceeds Durable Objects' 13,000 GB-s/day free tier, requiring the $5/month Cloudflare Workers Paid plan regardless of voice provider.*

---

## 4. Optimizing Cloudflare's Free Tier (100k Requests/Day)

How Cloudflare actually meters the Free plan:
- **Workers Free:** 100,000 requests/day (**separate bucket** from DO), 10 ms CPU/invocation, 50 outbound `fetch()` subrequests/invocation.
- **Durable Objects Free:** **separate** 100,000 requests/day (incoming WebSocket messages bill **20:1**; outgoing WS messages are **free**; HTTP upgrades & alarms bill 1:1), **13,000 GB-s/day duration** (PlayDen's first real limit), **100,000 SQL rows written/day**.
- Outbound `fetch()` calls from a Worker/DO to Cloudflare RealtimeKit or SFU do **not** count toward the 100k Worker/DO request caps.

### Voice Impact on Worker / DO Quotas (12 players, 3-hour night)

| Approach | Extra Worker Reqs | Extra DO Reqs | Extra DO SQL Writes | Extra DO Duration |
| --- | --- | --- | --- | --- |
| **RealtimeKit** | ~12–48 (token minting) | ~5–20 | **0** | **~0 GB-s** (DO hibernates during voice) |
| **Raw SFU (over existing Room WS)** | **0** | **~25–60** (20:1 WS ratio) | **0** | **~1–5 GB-s** (DO hibernates during voice) |
| **Raw SFU (naive `/api/sfu/*` HTTP proxy)** | ~500–1,500 *(avoid)* | ~50 | 0 | ~1–5 GB-s |

**Key Free-Tier Rules:**
1. **Audio never touches Workers or Durable Objects**—browsers stream directly to Cloudflare's voice edge while the Room DO hibernates.
2. **Voice is opt-in per person (D70):** one meeting per room; nobody connects until they tap "Join voice", and they stay until "Leave". Only people who joined burn participant-minutes.
3. **If ever building Raw SFU:** tunnel signaling over the **existing Room DO WebSocket** (not separate HTTP routes), store `{ voiceSessionId, voiceTrackName }` in **`ws.serializeAttachment()`** (survives DO hibernation with **0 SQL writes**), and batch up to **64 tracks** per `/tracks/new` pull call.

---

## 5. Reusing (RealtimeKit) vs. Building In-House (Raw SFU): Real Failure Modes

**Lag, audio quality, and basic echo cancellation are identical** on both—they use the same Cloudflare SFU/TURN network and the same browser WebRTC engine.

What differs is **who maintains mobile browser edge cases** vs **how much control PlayDen has over audio routing**:

### Issues That Hit In-House Raw SFU (and Why They Occur)
1. **iOS WebKit Sandbox (affects *every* iPhone browser—Safari, Chrome, Edge):**
   - **Autoplay lock:** Refuses to play remote audio until triggered inside a direct user tap.
   - **Screen lock / app switching:** iOS freezes web tabs and detaches audio hardware; returning often leaves WebRTC looking "connected" in JS while silent (`ERR1608`). Requires explicit `visibilitychange` audio recovery.
   - **Bluetooth earbuds (A2DP → HFP switch):** Opening the mic forces AirPods/TWS from stereo playback mode (A2DP) into low-bitrate mono call mode (HFP); inserting/removing earbuds mid-call can drop the audio route unless tracks re-attach cleanly.
2. **Hardware Echo Cancellation (AEC) Trap (iOS Safari & Chrome):**
   - Routing remote WebRTC streams through the `Web Audio API` (`AudioContext`) breaks hardware AEC and causes loud echo. Remote voices must play through direct `<audio>` elements, with speaking indicators read from `RTCRtpReceiver.getSynchronizationSources()[0].audioLevel` (RFC 6464 RTP header—no `AudioContext` needed).
3. **SDP Signaling Glare:**
   - Simultaneous joins/mutes cause colliding SDP offers. Fixing this requires **two `RTCPeerConnection`s per player** (1 Publish PC + 1 Subscribe PC—the architecture used by Cloudflare's `cloudflare/meet`) plus a strict per-session mutation queue (`requiresImmediateRenegotiation` serialized).
4. **Wi-Fi ↔ 4G/5G Handoffs:**
   - IP changes freeze UDP silently. Requires detecting `disconnected` state, running `iceRestart`, and falling back to recreating the SFU session cleanly if offline >30 seconds.
5. **Cloudflare SFU 30-Second Media Inactivity Timeout:**
   - Cloudflare's raw SFU garbage-collects any published track that sends zero RTP packets for 30 seconds. Because `track.enabled = false` stops packets on some browsers, a player muted for >30s can silently lose their track unless mute either **unpublishes/republishes** or sends silent keep-alive frames.
6. **Ongoing OS Updates:**
   - Future iOS releases periodically break WebRTC audio routes. With RealtimeKit, Cloudflare's SDK team ships the patch; with Raw SFU, PlayDen debugs it on real iPhones.

### Where In-House Raw SFU Beats Pre-Built RealtimeKit
- **Cost at scale:** $0/month well past 150 concurrent players (1,000 GB free vs 10,000 mins free).
- **Dynamic game voice graphs:** RealtimeKit is meeting-centric (separate channels mean separate meetings/breakout rooms with a 1–3s reconnect drop). Raw SFU keeps **1 persistent connection** and lets the Room DO switch who hears whom in **<200 ms** (ideal for Mafia night channels, Codenames team splits, strict spectator isolation, and server-enforced Secret Hitler execution mutes via `PUT /tracks/close`).

---

## 6. Architectural Decision & Safe Migration Strategy

**Decision:** Start on **Cloudflare RealtimeKit (Audio-Only preset)** now to ship Codenames, Secret Hitler, and Wavelength quickly with battle-tested mobile audio stability and **$0–$3/month** expected early cost. Keep **Cloudflare Realtime SFU** as the bounded, low-risk swap-in if scale or game mechanics demand it.

### The 3-Layer Boundary (Makes ~70–75% of Code Survive Any Migration)

```
┌──────────────────────────────────────────────────────────┐
│ Layer 1: Game Voice Rules & Room State (100% KEPT)       │
│ • Pure game.voice(state) -> who may speak this phase     │
│ • Room DO is source of truth for channels & mute rules   │
├──────────────────────────────────────────────────────────┤
│ Layer 2: PlayDen Voice UI (100% KEPT)                    │
│ • useVoice() hook (join, leave, mute, PTT, speakingIds,  │
│   per-player volume)                                     │
│ • PlayDen's own UI components (NEVER RealtimeKit's UI)   │
├──────────────────────────────────────────────────────────┤
│ Layer 3: VoiceTransport Adapter (SWAPPABLE)              │
│ • Today: RealtimeKitAdapter (tokens + RealtimeKit SDK)   │
│ • Later (if needed): RawSfuAdapter (Room WS + 2-PC)      │
└──────────────────────────────────────────────────────────┘
```

### Non-Negotiable Rules When Building Voice Now
1. **Zero RealtimeKit imports outside the adapter.** Games and UI talk only to `game.voice(state)` and `useVoice()`. Never embed RealtimeKit's pre-built UI components.
2. **Use the `Audio-Only` preset** ($0.0005/min) from Day 1.
3. **One opt-in call per room** (D70); games only mute, they never move people to another channel.
4. **Muting is soft (checked 2026-12-11):** `active-session/mute` and `mute-all` work, but `allow_unmute` is deprecated and ignored, so a muted player can unmute if their preset allows audio. PlayDen disables the unmute button until the phase ends; a listen-only preset (`can_produce: NOT_ALLOWED`, needs a rejoin) is the hard block if needed. Still to test on a phone: whether a preset change reaches someone already connected.

### When & How to Migrate to Raw SFU Later (Only If Triggered)
- **Triggers:** Monthly RealtimeKit bill crosses **~$15–$20/month** (~35k–45k mins/mo), **or** a future game (e.g. Mafia) needs instant sub-room channel switching without meeting reconnects.
- **Estimated migration effort (behind a feature flag so live rooms never break):**
  - Server SFU coordinator + Room WS signaling (`ws.serializeAttachment`): ~2–4 hours with AI + Vitest tests.
  - Client 2-PC WebRTC adapter (`RawSfuAdapter`): ~3–5 hours with AI.
  - Real-device QA (iPhone Safari, Android Chrome, Bluetooth earbuds, 4G↔Wi-Fi switch, screen lock, 45s+ mute test, 10-player call): 2–4 evening test sessions across ~1 week.
