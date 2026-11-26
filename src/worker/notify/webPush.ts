import { buildPushPayload, type PushSubscription, type VapidKeys } from "@block65/webcrypto-web-push";
import type { Notification, Notifier, SendReport } from "./types.ts";

export interface StoredSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export class SubscriptionStore {
  private readonly db: D1Database;
  constructor(db: D1Database) {
    this.db = db;
  }

  async list(): Promise<StoredSubscription[]> {
    const { results } = await this.db.prepare("SELECT endpoint, p256dh, auth FROM push_subscriptions").all<StoredSubscription>();
    return results;
  }
  async has(endpoint: string) {
    return (await this.db.prepare("SELECT 1 AS x FROM push_subscriptions WHERE endpoint = ?").bind(endpoint).first()) !== null;
  }
  async upsert(s: StoredSubscription, userAgent: string | null) {
    await this.db
      .prepare(
        `INSERT INTO push_subscriptions (endpoint, p256dh, auth, user_agent, created_at) VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, user_agent = ?4`,
      )
      .bind(s.endpoint, s.p256dh, s.auth, userAgent, new Date().toISOString())
      .run();
  }
  async remove(endpoint: string) {
    await this.db.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").bind(endpoint).run();
  }
  async markOk(endpoint: string) {
    await this.db.prepare("UPDATE push_subscriptions SET last_ok_at = ? WHERE endpoint = ?").bind(new Date().toISOString(), endpoint).run();
  }
}

/** Web Push(VAPID + aes128gcm). 404/410 응답이면 끊긴 구독으로 보고 지운다. */
export class WebPushNotifier implements Notifier {
  private readonly store: SubscriptionStore;
  private readonly vapid: VapidKeys;
  private readonly log: (msg: string, data?: unknown) => void;
  constructor(store: SubscriptionStore, vapid: VapidKeys, log: (msg: string, data?: unknown) => void = () => {}) {
    this.store = store;
    this.vapid = vapid;
    this.log = log;
  }

  async send(n: Notification): Promise<SendReport> {
    const report: SendReport = { sent: 0, removed: 0, failed: 0 };
    const data = JSON.stringify(n);
    for (const s of await this.store.list()) {
      const sub: PushSubscription = { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } };
      try {
        const payload = await buildPushPayload({ data, options: { ttl: 60 * 60 * 12, urgency: "high", topic: topicOf(n.tag) } }, sub, this.vapid);
        const res = await fetch(s.endpoint, payload);
        if (res.ok) {
          report.sent++;
          await this.store.markOk(s.endpoint);
        } else if (res.status === 404 || res.status === 410) {
          report.removed++;
          await this.store.remove(s.endpoint);
        } else {
          report.failed++;
          this.log("푸시 실패", { status: res.status, body: (await res.text()).slice(0, 200) });
        }
      } catch (e) {
        report.failed++;
        this.log("푸시 예외", String(e));
      }
    }
    return report;
  }
}

/** Topic 헤더는 URL-safe base64 문자 32자 이내여야 한다 */
function topicOf(tag?: string): string | undefined {
  if (!tag) return undefined;
  const t = tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
  return t || undefined;
}
