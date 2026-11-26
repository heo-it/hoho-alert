import { beforeEach, describe, expect, it } from "vitest";
import { runCollect, type CollectDeps } from "../src/worker/collector/run.ts";
import { MAX_LIST_PAGES } from "../src/worker/collector/plan.ts";
import { fixture } from "./helpers.ts";
import { MemoryNotifier, MemoryRepo } from "./fakes.ts";

const P1 = fixture("job_yoga_list.sample.html");
const P2 = fixture("job_yoga_list_p2.sample.html");

const row = (srl: number, title: string, region = "서울 마포구") =>
  `<td class="no">999999</td><td class="m_no"><span class="ico_secret">진행중</span></td><td class="m_no">${region}</td><td class="m_no" title=""><span>제한 없음</span></td><td class="title"><a href="https://www.hohoyoga.com/job_yoga/${srl}" class="hx">${title}</a></td><td class="author"><span>새센터</span></td></tr><tr>`;

/** 1페이지 맨 위에 새 글 한 건을 끼워 넣는다(원래 마지막 행은 그대로 둬도 된다). */
function withNewTop(html: string, srl: number, title: string, region = "서울 마포구"): string {
  const i = html.indexOf('<td class="no">');
  return html.slice(0, i) + row(srl, title, region) + html.slice(i);
}

describe("runCollect", () => {
  let repo: MemoryRepo;
  let notifier: MemoryNotifier;
  let pages: Record<number, string | Error>;
  let fetched: number[];
  const deps = (): CollectDeps => ({
    repo,
    notifier,
    fetchPage: async (page, _session) => {
      fetched.push(page);
      const v = pages[page];
      if (v instanceof Error) throw v;
      return v;
    },
    sleep: async () => {},
    now: () => "2026-11-26T03:00:00.000Z",
  });

  beforeEach(() => {
    repo = new MemoryRepo();
    notifier = new MemoryNotifier();
    pages = { 1: P1, 2: P2 };
    fetched = [];
  });

  it("첫 실행은 알림 없이 DB만 채운다", async () => {
    const r = await runCollect(deps());
    expect(r).toMatchObject({ firstRun: true, fresh: 5, notified: 0 });
    expect(repo.rows.size).toBe(5);
    expect(notifier.sent).toHaveLength(0);
    expect(fetched).toEqual([1]);
  });

  it("다시 실행하면 신규 0건", async () => {
    await runCollect(deps());
    const r = await runCollect(deps());
    expect(r).toMatchObject({ firstRun: false, fresh: 0, notified: 0 });
    expect(fetched).toEqual([1, 1]);
  });

  it("새 글이 조건에 맞으면 알림을 보내고 원문 링크를 단다", async () => {
    await runCollect(deps());
    pages[1] = withNewTop(P1, 41000001, "합정역 화목 저녁 하타 요가 강사님 구합니다");
    pages[2] = P1; // 2페이지는 아는 글뿐
    const r = await runCollect(deps());
    expect(r).toMatchObject({ fresh: 1, notified: 1 });
    expect(notifier.sent[0]).toMatchObject({
      title: "[마포구] 합정역 화목 저녁 하타 요가 강사님 구합니다",
      url: "https://www.hohoyoga.com/job_yoga/41000001",
    });
    expect(repo.rows.get(41000001)!.state).toBe("notified");
  });

  it("조건에 안 맞는 새 글은 알림 없이 제외로 기록한다", async () => {
    await runCollect(deps());
    repo.settings = { ...repo.settings, regions: ["서울 강남구"] };
    pages[1] = withNewTop(P1, 41000002, "합정역 강사 구인");
    pages[2] = P1;
    const r = await runCollect(deps());
    expect(r).toMatchObject({ fresh: 1, notified: 0 });
    expect(repo.rows.get(41000002)).toMatchObject({ state: "excluded", match: { pass: false, reasons: ["지역 불일치(서울 마포구)"] } });
  });

  it("처음 보는 글이 나오는 동안 다음 페이지를 읽고, 전부 아는 글인 페이지에서 멈춘다", async () => {
    await repo.setState("initialized", "1");
    pages[3] = P1; // 1페이지와 같은 글들 → 새 글 0건
    const r = await runCollect(deps());
    expect(fetched).toEqual([1, 2, 3]);
    expect(r).toMatchObject({ pages: 3, fresh: 8 });
  });

  it("1페이지에 새 글이 한 건만 섞여 있어도 2페이지를 확인한다", async () => {
    await runCollect(deps()); // 1페이지 5건 기준 저장
    await runCollect({ ...deps() }); // 아는 글뿐 → 1페이지로 끝
    pages[1] = withNewTop(P1, 41000003, "망원 아침 요가");
    pages[2] = P1; // 아는 글뿐
    fetched = [];
    const r = await runCollect(deps());
    expect(fetched).toEqual([1, 2]);
    expect(r.fresh).toBe(1);
  });

  it(`아무리 새 글이 이어져도 ${MAX_LIST_PAGES}페이지에서 멈추고, 중간 페이지가 실패하면 거기까지만 처리한다`, async () => {
    await repo.setState("initialized", "1");
    for (let p = 1; p <= MAX_LIST_PAGES + 2; p++) pages[p] = `<table><tr>${row(42000000 + p, `강사 구인 ${p}`)}</tr></table>`;
    let r = await runCollect(deps());
    expect(fetched).toHaveLength(MAX_LIST_PAGES);
    expect(r.fresh).toBe(MAX_LIST_PAGES);

    repo = new MemoryRepo();
    await repo.setState("initialized", "1");
    pages[3] = new Error("목록 3페이지 HTTP 500");
    fetched = [];
    r = await runCollect(deps());
    expect(fetched).toEqual([1, 2, 3]);
    expect(r).toMatchObject({ pages: 2, fresh: 2 });
  });

  it("파싱 0건이 3회 연속이면 '수집 오류' 알림을 한 번만 보낸다", async () => {
    await runCollect(deps());
    pages[1] = "<html>점검 중</html>";
    for (let i = 0; i < 5; i++) await runCollect(deps());
    expect(notifier.sent.map((n) => n.title)).toEqual(["호호요가 알림: 수집 오류"]);
    pages[1] = P1;
    await runCollect(deps());
    expect(await repo.getState("fail_streak")).toBe("0");
  });

  it("요청 자체가 실패해도 연속 실패로 센다", async () => {
    await runCollect(deps());
    pages[1] = new Error("HTTP 403");
    for (let i = 0; i < 3; i++) await runCollect(deps());
    expect(notifier.sent).toHaveLength(1);
    expect(notifier.sent[0].body).toContain("HTTP 403");
  });
});
