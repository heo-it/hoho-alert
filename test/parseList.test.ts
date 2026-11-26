import { describe, expect, it } from "vitest";
import { parseList } from "../src/worker/collector/parseList.ts";
import { fixture, hasFixture } from "./helpers.ts";

// 샘플은 실제 목록 마크업에 가짜 값을 넣은 것(scripts/make-sample-fixture.py)
describe("parseList — 1페이지(샘플)", () => {
  const items = parseList(fixture("job_yoga_list.sample.html"));

  it("모든 행을 읽는다", () => {
    expect(items.map((i) => i.no)).toEqual([900005, 900004, 900003, 900002, 900001]);
  });

  it("첫 행의 각 칸을 읽는다", () => {
    expect(items[0]).toEqual({
      srl: 50000005,
      no: 900005,
      status: "진행중",
      region: "서울 중구",
      deadline: "2026-12-31",
      bumpedAt: "2026-11-26T12:12:00+09:00",
      title: "[주 1회/수요일 22시] 샘플복싱 요가 강사 모집합니다.",
      url: "https://www.hohoyoga.com/job_yoga/50000005",
    });
  });

  it("마감 '제한 없음'은 null", () => {
    expect(items.find((i) => i.no === 900003)!.deadline).toBeNull();
  });

  it("제목의 HTML 엔티티를 풀고 공백을 정리한다", () => {
    const row = items.find((i) => i.no === 900002)!;
    expect(row.title).toBe("[공덕요가] 샘플필라테스 공덕점 월수금 오후 요가 & 플라잉 구인 (12월부터)");
  });

  it("작성자(다른 이용자의 닉네임)는 읽지 않는다 — 약관 10조 ⑦-⑨ 개인정보 수집·저장 금지", () => {
    for (const i of items) expect(i).not.toHaveProperty("author");
  });
});

describe("parseList — 2페이지(샘플)", () => {
  const items = parseList(fixture("job_yoga_list_p2.sample.html"));

  it("index.php?...&document_srl= 링크에서도 글번호를 읽고 url은 정규 형식으로 만든다", () => {
    expect(items[0]).toMatchObject({ no: 899999, srl: 49999999, url: "https://www.hohoyoga.com/job_yoga/49999999" });
  });

  it("기간종료 상태와 경기 지역을 읽는다", () => {
    expect(items.find((i) => i.no === 899998)!.status).toBe("기간종료");
    expect(items.find((i) => i.no === 899997)!.region).toBe("경기 과천시");
  });
});

describe("parseList — 구조가 바뀐 페이지", () => {
  it("행이 없으면 빈 배열", () => {
    expect(parseList("<html><body>점검 중</body></html>")).toEqual([]);
  });
});

describe.skipIf(!hasFixture("private/job_yoga_list.html"))("parseList — 실제 저장본(로컬 전용)", () => {
  it("1페이지 20건, 칸이 모두 채워진다", () => {
    const items = parseList(fixture("private/job_yoga_list.html"));
    expect(items).toHaveLength(20);
    expect(new Set(items.map((i) => i.srl)).size).toBe(20);
    for (const i of items) {
      expect(i.status).not.toBe("");
      expect(i.region).toMatch(/^\S+ \S+/);
      expect(i.title).not.toBe("");
      expect(i.bumpedAt).toMatch(/^20\d\d-\d\d-\d\dT\d\d:\d\d:00\+09:00$/);
    }
  });
  it("2페이지 20건, 1페이지와 겹치지 않는다", () => {
    const p1 = new Set(parseList(fixture("private/job_yoga_list.html")).map((i) => i.srl));
    const p2 = parseList(fixture("private/job_yoga_list_p2.html"));
    expect(p2).toHaveLength(20);
    expect(p2.some((i) => p1.has(i.srl))).toBe(false);
  });
});
