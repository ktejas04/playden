// Secrets are not in wrangler.toml, so `wrangler types` can't see them.
declare global {
  namespace Cloudflare {
    interface Env {
      GOOGLE_CLIENT_ID: string;
      GOOGLE_CLIENT_SECRET: string;
      ADMIN_EMAILS: string;
      /** Optional, local testing only: how long an empty room stays open, in ms. */
      ROOM_EMPTY_CLOSE_MS?: string;
      /** Optional: the 3-2-1 before play, in ms (tests set 0). */
      START_COUNTDOWN_MS?: string;
      /** Local testing only: "true" turns on test-player sign-in for local addresses (D48). */
      DEV_LOGIN?: string;
      /** Local testing only: test-player sign-in over a tunnel link needs this key (D71). */
      DEV_TUNNEL_KEY?: string;
      /** RealtimeKit (D69, D70); without all three, voice answers that it isn't set up. */
      REALTIMEKIT_ACCOUNT_ID?: string;
      REALTIMEKIT_APP_ID?: string;
      REALTIMEKIT_API_TOKEN?: string;
    }
  }
}

export type Env = Cloudflare.Env;
