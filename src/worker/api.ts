import { Hono } from "hono";
import { makeNotifier } from "./app.ts";
import { bearerAuth } from "./auth.ts";
import { collectorApi } from "./collectorApi.ts";
import { D1Repo } from "./db.ts";
import { SubscriptionStore } from "./notify/webPush.ts";
import { normalizeSettings } from "./settings.ts";

export const api = new Hono<{ Bindings: Env }>().basePath("/api");

api.get("/health", (c) => c.json({ ok: true }));
// VAPID 공개키는 비밀이 아니다(브라우저가 구독할 때 필요)
api.get("/config", (c) => c.json({ vapidPublicKey: c.env.VAPID_PUBLIC_KEY ?? null }));

api.use("/*", bearerAuth((env) => env.API_TOKEN));
api.route("/collector", collectorApi);

api.get("/status", async (c) => {
  const repo = new D1Repo(c.env.DB);
  const subs = await new SubscriptionStore(c.env.DB).list();
  return c.json({
    counts: await repo.counts(),
    state: await repo.allState(),
    subscriptions: subs.length,
    bodyCheck: Boolean(c.env.HOHO_USER_ID && c.env.HOHO_PASSWORD),
  });
});

api.get("/postings", async (c) => {
  const all = c.req.query("all") === "1";
  const rows = await new D1Repo(c.env.DB).listPostings({
    states: all ? ["notified", "excluded", "pending"] : ["notified"],
    limit: Math.min(Number(c.req.query("limit") ?? 50) || 50, 200),
  });
  return c.json({ postings: rows });
});

api.get("/settings", async (c) => c.json(await new D1Repo(c.env.DB).getSettings()));
api.put("/settings", async (c) => {
  const s = normalizeSettings(await c.req.json().catch(() => ({})));
  await new D1Repo(c.env.DB).saveSettings(s);
  return c.json(s);
});

api.post("/push/subscribe", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
  const endpoint = body?.endpoint;
  if (!endpoint?.startsWith("https://") || !body?.keys?.p256dh || !body.keys.auth) return c.json({ error: "구독 정보가 올바르지 않습니다" }, 400);
  await new SubscriptionStore(c.env.DB).upsert({ endpoint, p256dh: body.keys.p256dh, auth: body.keys.auth }, c.req.header("User-Agent") ?? null);
  return c.json({ ok: true });
});
api.post("/push/unsubscribe", async (c) => {
  const { endpoint } = (await c.req.json().catch(() => ({}))) as { endpoint?: string };
  if (endpoint) await new SubscriptionStore(c.env.DB).remove(endpoint);
  return c.json({ ok: true });
});
api.post("/push/check", async (c) => {
  const { endpoint } = (await c.req.json().catch(() => ({}))) as { endpoint?: string };
  return c.json({ subscribed: endpoint ? await new SubscriptionStore(c.env.DB).has(endpoint) : false });
});
api.post("/push/test", async (c) => {
  const report = await makeNotifier(c.env).send({
    title: "호호요가 알림 테스트",
    body: "이 알림이 보이면 푸시 설정이 끝난 거예요. 탭하면 구인 게시판이 열립니다.",
    url: "https://www.hohoyoga.com/job_yoga",
    tag: "test",
  });
  return c.json(report);
});
