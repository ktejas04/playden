# 043 — Room voice, and a tunnel link for testing
Phase: 7 (Voice)
Depends on: 038
Touches: packages/engine/src/GameDefinition.ts, packages/protocol/src/{messages,api}.ts, apps/server/src/{env,config}.ts, apps/server/src/auth/{devLogin,routes}.ts, apps/server/src/room/{Room,voice}.ts, apps/server/tests/{devLogin,voice,roomVoice}.test.ts, apps/web/vite.config.ts, apps/web/package.json, apps/web/src/{api,main}.ts(x), apps/web/src/room/useRoomSocket.ts, apps/web/src/room/voice/* (new), apps/web/tests/voiceRules.test.ts, apps/web/src/room/GameScreen.tsx, apps/web/src/screens/Room.tsx, README.md, docs/PROJECT.md
Spec: docs/design/voice.md; PROJECT.md Voice chat, D69, D70, D71, D72, D73, D74, D75

Room-level voice, and no-voice games taking their players out of it (`voice` in the contract, D72). Per-phase mute rules, host mute and remove from voice come with Codenames.

## Server
1. RealtimeKit credentials (`REALTIMEKIT_ACCOUNT_ID`, `REALTIMEKIT_APP_ID`, `REALTIMEKIT_API_TOKEN`) are optional secrets; without them a join answers "Voice isn't set up on this server".
2. `voice.join` over the room socket: the Room object creates the room's RealtimeKit meeting on first use (one per room, D70), adds the person with the `player` preset (audio-only) and their PlayDen id as `custom_participant_id`, and answers `voice.token`. A person who joined before gets a fresh token for the same participant. Failures answer `voice.failed`.
3. The meeting id and each person's participant id live in the room's storage and go with it when the room closes.

## Web (D72)
1. Entering a room joins its call muted; the SDK loads then. The mic icon unmutes, and the browser asks for the microphone (never the camera) at the first unmute. Leave voice keeps someone out until Join voice.
2. Who is in voice and who is speaking show on the player rows. In a game, the header has a mic button; in a no-voice game its seated players are out of the call (`stepsOutOfVoice`), shown as a disabled headphones-off icon.
3. The room marks its meeting inactive when it closes.
4. All RealtimeKit code sits in `room/voice/realtimeKit.ts` (deep dive §6): screens use `useVoice()` only.
5. iPhone audio that the browser blocked starts on the next tap ("Tap to hear voice"), shown only for a real block (`NotAllowedError`).
6. Others' audio plays through our own audio element per person, kept through mutes and dropped when they leave. The SDK's playback (`modules.experimentalAudioPlayback`) is off: it detached a track the moment its mute arrived, cutting the last words in the playout buffer and replaying them at the next unmute; without it, the core SDK plays nothing at all.
7. Speaking lights come from measuring each unmuted person's loudness (`SPEAKING_LEVEL`, `SPEAKING_HOLD_MS` in `voiceRules.ts`), several at once; the SDK's `activeSpeaker` names only the loudest, and only when that changes.
8. Mute shows at once but the mic keeps sending for `MUTE_TAIL_MS` (800 ms): a phone's voice reaches others ~0.8 s late, so muting at once lost the last words.
9. Idle for `IDLE_LEAVE_MS` (10 minutes) — alone in the call, or muted with the page hidden — the device leaves voice with a notice (`idleInVoice`, D74).
10. The room kicks someone from the call (`RealtimeKit.kick`) when their last room connection drops or their device sends `voice.leave` (Leave voice, idle leave, a dropped call); joins don't kick. A kicked or dropped device rejoins after `REJOIN_DELAY_MS`, giving up if it drops again within `REJOIN_GIVE_UP_MS`; the reason voice is off shows under Join voice; browsers count each person once (`peopleInCall`) (D75).

## Tunnel testing (D71)
1. `cloudflared tunnel --url http://localhost:5173` gives an https link; Vite allows `*.trycloudflare.com`.
2. Test-player sign-in works on that link only with `?tunnel=<DEV_TUNNEL_KEY>`; the key is kept for the tab and sent as a header. Anything else on a public host stays 404 (D48).

## Done when
- [x] Unit tests: tunnel sign-in rules, RealtimeKit calls, `voice.join` answers, meeting marked inactive on close, who steps out, loudness and speaking hold, idle in voice
- [x] `pnpm typecheck && pnpm lint && pnpm test` pass (apart from the Sketch Battle word count, which is separate work)
- [x] Manual: PC speakers, PC wired earphones (unplugging moves sound to the speakers), phone speaker, phone Bluetooth earbuds; two people over the tunnel, both directions; quick unmute-speak-mute keeps the last words; speaking lights
- [x] Manual: Flip 7 with 3 players: seated players step out at Start, the audience keeps talking, players come back muted after the game; Leave voice → Join voice; the meeting shows INACTIVE after the room closes
- [x] Manual, in production: screen lock and switching apps on a phone (dev reloads the page on return: Vite's reconnect), two real accounts; killed app, quick rejoins, airplane mode, Leave voice and idle leave all leave one connection per person (D75); meeting on and off in the dashboard

## Testing notes
- Two devices in one room echo on speakers (each mic hears the other's speaker); use earphones on one side.
- Android gives the mic to one app at a time: a second browser on the same phone silenced the first until both were closed. One browser per device.
- Android Bluetooth routing can lag; YouTube showed the same, so it is the phone, not PlayDen.

