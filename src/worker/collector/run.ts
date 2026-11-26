import { listFilter } from "../filter/index.ts";
import { formatNotification } from "../notify/format.ts";
import type { Notifier } from "../notify/types.ts";
import type { Settings } from "../settings.ts";
import type { Extracted, ListItem, Verdict } from "../types.ts";
import { parseList } from "./parseList.ts";
import { planCollect, splitNew } from "./plan.ts";

export type PostingState = "baseline" | "excluded" | "pending" | "notified";

export interface PostingRow {
  item: ListItem;
  state: PostingState;
  match: Verdict | null;
  extracted: Extracted | null;
  firstSeenAt: string;
  lastSeenAt: string;
  notifiedAt: string | null;
}

/** 수집에 필요한 저장소 연산. D1 구현은 db.ts, 테스트는 메모리 구현. */
export interface Repo {
  getState(key: string): Promise<string | null>;
  setState(key: string, value: string): Promise<void>;
  getSettings(): Promise<Settings>;
  knownSrls(srls: number[]): Promise<Set<number>>;
  touchSeen(items: ListItem[], now: string): Promise<void>;
  insertFresh(rows: Omit<PostingRow, "firstSeenAt" | "lastSeenAt" | "notifiedAt">[], now: string): Promise<void>;
  pending(limit: number): Promise<PostingRow[]>;
  finish(srl: number, patch: Pick<PostingRow, "state" | "match" | "extracted">, notifiedAt: string | null): Promise<void>;
}

/** 목록 페이지 요청. session은 같은 실행 안에서 쿠키를 이어 쓰기 위한 상자(2페이지는 쿠키·Referer가 있어야 열린다). */
export type FetchPage = (page: number, session: ListSession) => Promise<string>;
export interface ListSession {
  cookie?: string;
}

/**
 * 2단계: 1차 통과 글의 본문을 읽어 값을 뽑고 2차 판정을 한다. 없으면 1차 결과로 바로 보낸다.
 * 반환 null = 이번 실행에서는 더 읽지 않음(실행당 한도·로그인 중단) → 다음 실행으로 미룬다.
 */
export interface Enricher {
  /** 한 실행에서 처리할 최대 건수(본문 요청 수) */
  limit: number;
  enrich(row: PostingRow, settings: Settings): Promise<{ verdict: Verdict; extracted: Extracted | null } | null>;
}

export interface CollectDeps {
  repo: Repo;
  notifier: Notifier;
  fetchPage: FetchPage;
  sleep: (ms: number) => Promise<void>;
  now: () => string;
  enricher?: Enricher;
  log?: (msg: string, data?: unknown) => void;
}

export interface CollectResult {
  firstRun: boolean;
  pages: number;
  parsed: number;
  fresh: number;
  excluded: number;
  notified: number;
  error?: string;
}

/** 요청 사이 간격(robots.txt Crawl-delay 1초보다 넉넉히) */
export const REQUEST_GAP_MS = 1500;
const FAIL_ALERT_AT = 3;
/** 본문 없이 보내는 경우 한 번에 보낼 최대 알림 수(폭주 방지). 하루 1회 수집이라 하루치를 다 보낼 만큼 둔다. */
const MAX_NOTIFY_PER_RUN = 50;

export async function runCollect(d: CollectDeps): Promise<CollectResult> {
  const log = d.log ?? (() => {});
  const now = d.now();
  const firstRun = (await d.repo.getState("initialized")) === null;
  const result: CollectResult = { firstRun, pages: 0, parsed: 0, fresh: 0, excluded: 0, notified: 0 };

  // 1) 목록 읽기
  const session: ListSession = {};
  let items: ListItem[];
  try {
    const html = await d.fetchPage(1, session);
    result.pages = 1;
    items = parseList(html);
    if (items.length === 0) throw new Error("목록에서 글을 하나도 찾지 못함(사이트 구조 변경 가능)");
  } catch (e) {
    return { ...result, error: await recordFailure(d, String((e as Error)?.message ?? e)) };
  }
  await d.repo.setState("fail_streak", "0");
  await d.repo.setState("last_ok_at", now);

  let known = await d.repo.knownSrls(items.map((i) => i.srl));
  let { fresh, seen } = splitNew(items, known);
  let freshOnPage = fresh.length;
  for (let page = 1; planCollect({ page, freshOnPage, isFirstRun: firstRun }).fetchNextPage; page++) {
    try {
      await d.sleep(REQUEST_GAP_MS);
      const more = parseList(await d.fetchPage(page + 1, session));
      result.pages = page + 1;
      const before = fresh.length;
      items = [...items, ...more];
      known = await d.repo.knownSrls(items.map((i) => i.srl));
      ({ fresh, seen } = splitNew(items, known));
      freshOnPage = fresh.length - before;
    } catch (e) {
      log(`${page + 1}페이지 실패 — ${page}페이지까지만 처리`, String(e));
      break;
    }
  }
  result.parsed = items.length;
  result.fresh = fresh.length;

  // 2) 저장: 아는 글은 상태·갱신 시각만, 새 글은 1차 판정과 함께
  if (seen.length) await d.repo.touchSeen(seen, now);
  const settings = await d.repo.getSettings();
  const rows = fresh.map((item) => {
    if (firstRun) return { item, state: "baseline" as const, match: null, extracted: null };
    const v = listFilter(item, settings);
    if (!v.pass) result.excluded++;
    return { item, state: v.pass ? ("pending" as const) : ("excluded" as const), match: v, extracted: null };
  });
  if (rows.length) await d.repo.insertFresh(rows, now);
  if (firstRun) {
    await d.repo.setState("initialized", now);
    log("첫 실행 — 알림 없이 기준 데이터만 저장", { saved: rows.length });
    return result;
  }

  // 3) 1차 통과 글 처리: (2단계) 본문 확인 → 알림
  const limit = d.enricher ? d.enricher.limit : MAX_NOTIFY_PER_RUN;
  for (const row of await d.repo.pending(limit)) {
    let verdict = row.match ?? { pass: true, reasons: [], tags: [] };
    let extracted: Extracted | null = null;
    if (d.enricher) {
      const r = await d.enricher.enrich(row, settings);
      if (r === null) break; // 다음 실행으로 미룸
      ({ verdict, extracted } = r);
    }
    if (!verdict.pass) {
      result.excluded++;
      await d.repo.finish(row.item.srl, { state: "excluded", match: verdict, extracted }, null);
      continue;
    }
    const report = await d.notifier.send(formatNotification(row.item, verdict, extracted));
    log("알림", { srl: row.item.srl, ...report });
    result.notified++;
    await d.repo.finish(row.item.srl, { state: "notified", match: verdict, extracted }, d.now());
  }
  return result;
}

async function recordFailure(d: CollectDeps, message: string): Promise<string> {
  const streak = Number((await d.repo.getState("fail_streak")) ?? "0") + 1;
  await d.repo.setState("fail_streak", String(streak));
  await d.repo.setState("last_error", `${d.now()} ${message}`);
  if (streak === FAIL_ALERT_AT) {
    await d.notifier.send({
      title: "호호요가 알림: 수집 오류",
      body: `${FAIL_ALERT_AT}회 연속 실패 — ${message}`.slice(0, 180),
      url: "/",
      tag: "collect-error",
    });
  }
  return message;
}
