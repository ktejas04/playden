import { z } from "zod";
import type { Env } from "../env";

/**
 * Cloudflare RealtimeKit's REST API (D69): the server creates a room's meeting and hands each
 * person a token; browsers then connect to RealtimeKit directly, so audio never passes here.
 */
export interface VoiceCredentials {
  accountId: string;
  appId: string;
  apiToken: string;
}

export function voiceCredentials(env: Env): VoiceCredentials | null {
  const accountId = env.REALTIMEKIT_ACCOUNT_ID;
  const appId = env.REALTIMEKIT_APP_ID;
  const apiToken = env.REALTIMEKIT_API_TOKEN;
  return accountId && appId && apiToken ? { accountId, appId, apiToken } : null;
}

/** What a room keeps about its voice call: its meeting, and each person's participant id. */
export interface RoomVoice {
  meetingId: string;
  participants: Record<string, string>;
}

const meetingSchema = z.object({ data: z.object({ id: z.string().min(1) }) });
const participantSchema = z.object({
  data: z.object({ id: z.string().min(1), token: z.string().min(1) }),
});
const tokenSchema = z.object({ data: z.object({ token: z.string().min(1) }) });

export class RealtimeKitError extends Error {}

export class RealtimeKit {
  constructor(
    private readonly credentials: VoiceCredentials,
    private readonly fetcher: typeof fetch = (input, init) => fetch(input, init),
  ) {}

  async createMeeting(title: string): Promise<string> {
    const body = await this.request("POST", "/meetings", { title });
    return meetingSchema.parse(body).data.id;
  }

  /** `personId` is the PlayDen user id, so browsers can tell who each voice participant is. */
  async addParticipant(
    meetingId: string,
    person: { personId: string; name: string; presetName: string },
  ): Promise<{ participantId: string; token: string }> {
    const body = await this.request("POST", `/meetings/${meetingId}/participants`, {
      custom_participant_id: person.personId,
      name: person.name,
      preset_name: person.presetName,
    });
    const { data } = participantSchema.parse(body);
    return { participantId: data.id, token: data.token };
  }

  /**
   * Removes every live connection of this participant from the call; nothing happens if no call
   * is live. Clears a killed app's leftover connection, which RealtimeKit keeps (and bills) until it
   * times out (D75).
   */
  async kick(meetingId: string, participantId: string): Promise<void> {
    await this.request(
      "POST",
      `/meetings/${meetingId}/active-session/kick`,
      { participant_ids: [participantId] },
      { allowNotFound: true },
    );
  }

  /** Nobody can join it again; its room has closed (D72). */
  async deactivateMeeting(meetingId: string): Promise<void> {
    await this.request("PATCH", `/meetings/${meetingId}`, { status: "INACTIVE" });
  }

  /** A new token for someone already added; null if RealtimeKit no longer knows them. */
  async refreshToken(meetingId: string, participantId: string): Promise<string | null> {
    const body = await this.request(
      "POST",
      `/meetings/${meetingId}/participants/${participantId}/token`,
      {},
      { allowNotFound: true },
    );
    return body === null ? null : tokenSchema.parse(body).data.token;
  }

  private async request(
    method: "POST" | "PATCH",
    path: string,
    payload: unknown,
    { allowNotFound = false }: { allowNotFound?: boolean } = {},
  ): Promise<unknown> {
    const { accountId, appId, apiToken } = this.credentials;
    const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/realtime/kit/${appId}${path}`;
    const response = await this.fetcher(url, {
      method,
      headers: { authorization: `Bearer ${apiToken}`, "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (allowNotFound && response.status === 404) return null;
    if (!response.ok) {
      throw new RealtimeKitError(`RealtimeKit ${path} answered ${response.status}`);
    }
    return response.json();
  }
}
