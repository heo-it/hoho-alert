import type { PostingRow, Repo } from "../src/worker/collector/run.ts";
import type { Notification, Notifier, SendReport } from "../src/worker/notify/types.ts";
import { DEFAULT_SETTINGS, type Settings } from "../src/worker/settings.ts";

export class MemoryRepo implements Repo {
  rows = new Map<number, PostingRow>();
  state = new Map<string, string>();
  settings: Settings = { ...DEFAULT_SETTINGS };

  async getState(key: string) {
    return this.state.get(key) ?? null;
  }
  async setState(key: string, value: string) {
    this.state.set(key, value);
  }
  async getSettings() {
    return this.settings;
  }
  async knownSrls(srls: number[]) {
    return new Set(srls.filter((s) => this.rows.has(s)));
  }
  async touchSeen(items: PostingRow["item"][], now: string) {
    for (const it of items) {
      const r = this.rows.get(it.srl)!;
      r.item = { ...r.item, status: it.status, bumpedAt: it.bumpedAt, deadline: it.deadline };
      r.lastSeenAt = now;
    }
  }
  async insertFresh(rows: Omit<PostingRow, "firstSeenAt" | "lastSeenAt" | "notifiedAt">[], now: string) {
    for (const r of rows) this.rows.set(r.item.srl, { ...r, firstSeenAt: now, lastSeenAt: now, notifiedAt: null });
  }
  async pending(limit: number) {
    return [...this.rows.values()].filter((r) => r.state === "pending").slice(0, limit);
  }
  async finish(srl: number, patch: Pick<PostingRow, "state" | "match" | "extracted">, notifiedAt: string | null) {
    Object.assign(this.rows.get(srl)!, patch, { notifiedAt });
  }
}

export class MemoryNotifier implements Notifier {
  sent: Notification[] = [];
  async send(n: Notification): Promise<SendReport> {
    this.sent.push(n);
    return { sent: 1, removed: 0, failed: 0 };
  }
}
