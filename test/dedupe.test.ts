import { describe, expect, it } from "vitest";
import { MAX_LIST_PAGES, planCollect, splitNew } from "../src/worker/collector/plan.ts";
import type { ListItem } from "../src/worker/types.ts";

const item = (srl: number): ListItem => ({
  srl,
  no: srl,
  status: "진행중",
  region: "서울 마포구",
  deadline: null,
  bumpedAt: null,
  title: `글 ${srl}`,
  author: "a",
  url: `https://www.hohoyoga.com/job_yoga/${srl}`,
});

describe("splitNew — 글번호 기준 중복 제거", () => {
  it("이미 본 글번호는 '갱신'으로 다시 올라와도 신규가 아니다", () => {
    const { fresh, seen } = splitNew([item(3), item(2), item(1)], new Set([1, 2]));
    expect(fresh.map((i) => i.srl)).toEqual([3]);
    expect(seen.map((i) => i.srl)).toEqual([2, 1]);
  });
  it("한 번의 수집 안에서 같은 글이 두 번 나오면(1·2페이지 경계) 한 번만 센다", () => {
    const { fresh } = splitNew([item(5), item(4), item(4)], new Set());
    expect(fresh.map((i) => i.srl)).toEqual([5, 4]);
  });
});

describe("planCollect — 다음 페이지 여부와 첫 실행", () => {
  it("이번 페이지에 처음 보는 글이 하나라도 있으면 다음 페이지도 읽는다(하루 1회 수집이라 여러 페이지에 걸쳐 쌓인다)", () => {
    expect(planCollect({ page: 1, freshOnPage: 1, isFirstRun: false }).fetchNextPage).toBe(true);
    expect(planCollect({ page: 3, freshOnPage: 20, isFirstRun: false }).fetchNextPage).toBe(true);
  });
  it("이번 페이지가 전부 아는 글이면 멈춘다", () => {
    expect(planCollect({ page: 1, freshOnPage: 0, isFirstRun: false }).fetchNextPage).toBe(false);
  });
  it(`최대 ${MAX_LIST_PAGES}페이지까지만 읽는다`, () => {
    expect(planCollect({ page: MAX_LIST_PAGES - 1, freshOnPage: 20, isFirstRun: false }).fetchNextPage).toBe(true);
    expect(planCollect({ page: MAX_LIST_PAGES, freshOnPage: 20, isFirstRun: false }).fetchNextPage).toBe(false);
  });
  it("첫 실행은 DB만 채우고 알림을 보내지 않으며, 다음 페이지도 읽지 않는다", () => {
    expect(planCollect({ page: 1, freshOnPage: 20, isFirstRun: true })).toEqual({ fetchNextPage: false, notify: false });
  });
});
