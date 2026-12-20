# 043 — Room voice, and a tunnel link for testing
Phase: 7 (Voice)
Depends on: 038
Touches: packages/engine/src/GameDefinition.ts, packages/protocol/src/{messages,api}.ts, apps/server/src/{env,config}.ts, apps/server/src/auth/{devLogin,routes}.ts, apps/server/src/room/{Room,voice}.ts, apps/server/tests/{devLogin,voice,roomVoice}.test.ts, apps/web/vite.config.ts, apps/web/package.json, apps/web/src/{api,main}.ts(x), apps/web/src/room/useRoomSocket.ts, apps/web/src/room/voice/* (new), apps/web/tests/voiceRules.test.ts, apps/web/src/room/GameScreen.tsx, apps/web/src/screens/Room.tsx, README.md, docs/PROJECT.md
Spec: docs/design/voice.md; PROJECT.md Voice chat, D69, D70, D71, D72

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
5. iPhone audio that the browser blocked starts on the next tap ("Tap to hear voice").

## Tunnel testing (D71)
1. `cloudflared tunnel --url http://localhost:5173` gives an https link; Vite allows `*.trycloudflare.com`.
2. Test-player sign-in works on that link only with `?tunnel=<DEV_TUNNEL_KEY>`; the key is kept for the tab and sent as a header. Anything else on a public host stays 404 (D48).

## Done when
- [x] Unit tests: tunnel sign-in rules, RealtimeKit calls, `voice.join` answers, meeting marked inactive on close, who steps out
- [x] `pnpm typecheck && pnpm lint && pnpm test` pass (apart from the Sketch Battle word count, which is separate work)
- [ ] Manual: PC speakers, PC wired earphones, phone speaker, phone Bluetooth earbuds; two people over the tunnel
