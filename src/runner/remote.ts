import type { PostingRow, Repo } from "../worker/collector/run.ts";
import type { Notification, Notifier, SendReport } from "../worker/notify/types.ts";
import type { Settings } from "../worker/settings.ts";
import type { ListItem } from "../worker/types.ts";

/** Worker의 /api/collector/* 를 부르는 작은 클라이언트 */
export class WorkerClient {
  readonly base: string;
  readonly token: string;
  readonly fetcher: typeof fetch;
  constructor(base: string, token: string, fetcher: typeof fetch = fetch) {
    this.base = base.replace(/\/+$/, "");
    this.token = token;
    this.fetcher = fetcher;
  }
  async post<T>(path: string, body: unknown): Promise<T> {
    const res = await this.fetcher(`${this.base}/api/collector${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.token}` },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new Error(`Worker ${path} ${res.status}: ${data.error ?? ""}`);
    return data as T;
  }
  async rpc<T>(op: string, ...args: unknown[]): Promise<T> {
    return (await this.post<{ result: T }>("/rpc", { op, args })).result;
  }
}

export class RemoteRepo implements Repo {
  private readonly c: WorkerClient;
  constructor(c: WorkerClient) {
    this.c = c;
  }
  getState(key: string) {
    return this.c.rpc<string | null>("getState", key);
  }
  async setState(key: string, value: string) {
    await this.c.rpc("setState", key, value);
  }
  getSettings() {
    return this.c.rpc<Settings>("getSettings");
  }
  async knownSrls(srls: number[]) {
    return new Set(await this.c.rpc<number[]>("knownSrls", srls));
  }
  async touchSeen(items: ListItem[], now: string) {
    await this.c.rpc("touchSeen", items, now);
  }
  async insertFresh(rows: Omit<PostingRow, "firstSeenAt" | "lastSeenAt" | "notifiedAt">[], now: string) {
    await this.c.rpc("insertFresh", rows, now);
  }
  pending(limit: number) {
    return this.c.rpc<PostingRow[]>("pending", limit);
  }
  async finish(srl: number, patch: Pick<PostingRow, "state" | "match" | "extracted">, notifiedAt: string | null) {
    await this.c.rpc("finish", srl, patch, notifiedAt);
  }
}

export class RemoteNotifier implements Notifier {
  private readonly c: WorkerClient;
  constructor(c: WorkerClient) {
    this.c = c;
  }
  send(n: Notification): Promise<SendReport> {
    return this.c.post<SendReport>("/notify", n);
  }
}
