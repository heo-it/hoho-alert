import { Hono } from "hono";
import { makeNotifier } from "./app.ts";
import type { PostingRow, PostingState } from "./collector/run.ts";
import { D1Repo } from "./db.ts";
import type { Notification } from "./notify/types.ts";
import type { ListItem } from "./types.ts";

/**
 * 수집기(GitHub Actions에서 도는 scripts/collect.ts)가 쓰는 API.
 * 호호요가는 Cloudflare Worker발 요청(CF-Worker 헤더)을 막기 때문에 읽기는 수집기가 하고, 저장·알림만 여기서 한다.
 * 본문 원문은 여기로 오지 않는다(수집기가 추출 값만 보낸다).
 */
export const collectorApi = new Hono<{ Bindings: Env }>();

const STATES: PostingState[] = ["baseline", "excluded", "pending", "notified"];
const str = (v: unknown) => {
  if (typeof v !== "string") throw new Error("문자열이어야 합니다");
  return v;
};
const isItem = (v: unknown): v is ListItem => {
  const o = v as ListItem;
  return !!o && Number.isInteger(o.srl) && typeof o.title === "string" && typeof o.url === "string";
};
const items = (v: unknown): ListItem[] => {
  if (!Array.isArray(v) || !v.every(isItem)) throw new Error("ListItem 배열이어야 합니다");
  return v;
};

type Op = (repo: D1Repo, args: unknown[]) => Promise<unknown>;
const OPS: Record<string, Op> = {
  getState: (r, [k]) => r.getState(str(k)),
  setState: (r, [k, v]) => r.setState(str(k), str(v)),
  getSettings: (r) => r.getSettings(),
  knownSrls: async (r, [srls]) => {
    if (!Array.isArray(srls) || !srls.every(Number.isInteger)) throw new Error("정수 배열이어야 합니다");
    return [...(await r.knownSrls(srls as number[]))];
  },
  touchSeen: (r, [xs, now]) => r.touchSeen(items(xs), str(now)),
  insertFresh: (r, [rows, now]) => {
    if (!Array.isArray(rows)) throw new Error("배열이어야 합니다");
    const ok = rows.every((x: Partial<PostingRow>) => isItem(x?.item) && STATES.includes(x.state as PostingState));
    if (!ok) throw new Error("행 형식이 올바르지 않습니다");
    return r.insertFresh(rows as PostingRow[], str(now));
  },
  pending: (r, [limit]) => r.pending(Math.min(Math.max(Number(limit) || 0, 0), 50)),
  finish: (r, [srl, patch, notifiedAt]) => {
    const p = patch as Pick<PostingRow, "state" | "match" | "extracted">;
    if (!Number.isInteger(srl) || !STATES.includes(p?.state)) throw new Error("형식이 올바르지 않습니다");
    return r.finish(srl as number, p, notifiedAt === null ? null : str(notifiedAt));
  },
};

/** 실행 시작마다 호출 — 감시(watchdog)용 연락 시각 기록 */
collectorApi.post("/hello", async (c) => {
  const repo = new D1Repo(c.env.DB);
  await repo.setState("last_contact_at", new Date().toISOString());
  await repo.deleteState("watchdog_alerted_at");
  return c.json({ ok: true });
});

collectorApi.post("/rpc", async (c) => {
  const { op, args } = (await c.req.json().catch(() => ({}))) as { op?: string; args?: unknown[] };
  const fn = op ? OPS[op] : undefined;
  if (!fn) return c.json({ error: `알 수 없는 op: ${op}` }, 400);
  try {
    return c.json({ result: (await fn(new D1Repo(c.env.DB), Array.isArray(args) ? args : [])) ?? null });
  } catch (e) {
    return c.json({ error: (e as Error).message }, 400);
  }
});

collectorApi.post("/notify", async (c) => {
  const n = (await c.req.json().catch(() => null)) as Notification | null;
  if (!n || typeof n.title !== "string" || typeof n.body !== "string" || typeof n.url !== "string") return c.json({ error: "알림 형식 오류" }, 400);
  return c.json(await makeNotifier(c.env).send({ title: n.title.slice(0, 200), body: n.body.slice(0, 500), url: n.url, tag: n.tag }));
});
