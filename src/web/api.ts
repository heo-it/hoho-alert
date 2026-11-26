import type { PostingRow } from "../worker/collector/run.ts";
import type { Settings } from "../worker/settings.ts";

const TOKEN_KEY = "hoho-alert-token";

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
export function setToken(t: string | null) {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* 저장 불가 환경 — 이번 세션만 */
  }
}

export class AuthError extends Error {}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken() ?? ""}`, ...init.headers },
  });
  if (res.status === 401) throw new AuthError("토큰이 맞지 않습니다");
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
  return body as T;
}

export interface Status {
  counts: Record<string, number>;
  state: Record<string, { value: string; updatedAt: string }>;
  subscriptions: number;
  bodyCheck: boolean;
}

export const api = {
  config: () => fetch("/api/config").then((r) => r.json() as Promise<{ vapidPublicKey: string | null }>),
  status: () => call<Status>("/status"),
  postings: (all: boolean) => call<{ postings: PostingRow[] }>(`/postings${all ? "?all=1" : ""}`),
  settings: () => call<Settings>("/settings"),
  saveSettings: (s: Settings) => call<Settings>("/settings", { method: "PUT", body: JSON.stringify(s) }),
  subscribe: (sub: PushSubscriptionJSON) => call<{ ok: true }>("/push/subscribe", { method: "POST", body: JSON.stringify(sub) }),
  unsubscribe: (endpoint: string) => call<{ ok: true }>("/push/unsubscribe", { method: "POST", body: JSON.stringify({ endpoint }) }),
  checkSub: (endpoint: string) => call<{ subscribed: boolean }>("/push/check", { method: "POST", body: JSON.stringify({ endpoint }) }),
  testPush: () => call<{ sent: number; removed: number; failed: number }>("/push/test", { method: "POST" }),
};
