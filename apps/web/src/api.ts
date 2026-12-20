import {
  type AccountStatus,
  type AdminUser,
  type ApiError,
  DEV_TUNNEL_KEY_HEADER,
  DEV_TUNNEL_KEY_PARAM,
  type Me,
  type Profile,
} from "@playden/protocol";

export class ApiFailure extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...init.headers },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw new ApiFailure(response.status, body?.error ?? "Something went wrong");
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function fetchMe(): Promise<Me | null> {
  try {
    return await request<Me>("/api/me");
  } catch (error) {
    if (error instanceof ApiFailure && error.status === 401) return null;
    throw error;
  }
}

const TUNNEL_KEY_STORAGE = "playden.tunnelKey";

/**
 * A tunnel link (D71) carries the dev server's key as `?tunnel=`; it's kept for this tab, so
 * sign-in still has it after the app moves to another page.
 */
export function rememberTunnelKey(location: Location): void {
  const key = new URLSearchParams(location.search).get(DEV_TUNNEL_KEY_PARAM);
  if (key) sessionStorage.setItem(TUNNEL_KEY_STORAGE, key);
}

function tunnelHeaders(): Record<string, string> {
  const key = sessionStorage.getItem(TUNNEL_KEY_STORAGE);
  return key ? { [DEV_TUNNEL_KEY_HEADER]: key } : {};
}

/** True only on a local dev server with DEV_LOGIN on (D48, D71); production answers 404. */
export async function devSignInEnabled(): Promise<boolean> {
  try {
    const response = await fetch("/auth/dev", { headers: tunnelHeaders() });
    return response.ok;
  } catch {
    return false;
  }
}

export async function devSignIn(name: string): Promise<void> {
  await request<undefined>("/auth/dev", {
    method: "POST",
    headers: tunnelHeaders(),
    body: JSON.stringify({ name }),
  });
}

export function saveProfile(profile: Profile): Promise<Me> {
  return request<Me>("/api/me/profile", { method: "PUT", body: JSON.stringify(profile) });
}

export function createRoom(): Promise<{ code: string }> {
  return request<{ code: string }>("/api/rooms", { method: "POST" });
}

export function listUsers(status: AccountStatus): Promise<AdminUser[]> {
  return request<AdminUser[]>(`/api/admin/users?status=${status}`);
}

export function approveUser(id: string): Promise<AdminUser> {
  return request<AdminUser>(`/api/admin/users/${encodeURIComponent(id)}/approve`, {
    method: "POST",
  });
}

export function declineUser(id: string): Promise<AdminUser> {
  return request<AdminUser>(`/api/admin/users/${encodeURIComponent(id)}/decline`, {
    method: "POST",
  });
}

export function unblockUser(id: string): Promise<AdminUser> {
  return request<AdminUser>(`/api/admin/users/${encodeURIComponent(id)}/unblock`, {
    method: "POST",
  });
}

export function askAgain(): Promise<Me> {
  return request<Me>("/api/me/ask-again", { method: "POST" });
}

export function banUser(id: string): Promise<AdminUser> {
  return request<AdminUser>(`/api/admin/users/${encodeURIComponent(id)}/ban`, { method: "POST" });
}

export async function signOut(): Promise<void> {
  await request<undefined>("/auth/logout", { method: "POST" });
}
