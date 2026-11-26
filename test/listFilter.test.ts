import { describe, expect, it } from "vitest";
import { listFilter } from "../src/worker/filter/index.ts";
import { DEFAULT_SETTINGS, type Settings } from "../src/worker/settings.ts";
import type { ListItem } from "../src/worker/types.ts";

const base: ListItem = {
  srl: 1,
  no: 1,
  status: "진행중",
  region: "서울 마포구",
  deadline: null,
  bumpedAt: null,
  title: "합정역 요가원 화목 저녁 하타 강사님 구합니다",
  author: "센터",
  url: "https://www.hohoyoga.com/job_yoga/1",
};
const s = (over: Partial<Settings>): Settings => ({ ...DEFAULT_SETTINGS, ...over });

describe("1차 필터 — 모집여부", () => {
  it("진행중이면 통과", () => {
    expect(listFilter(base, s({})).pass).toBe(true);
  });
  it("기간종료면 제외", () => {
    const v = listFilter({ ...base, status: "기간종료" }, s({}));
    expect(v.pass).toBe(false);
    expect(v.reasons).toContain("모집 종료(기간종료)");
  });
  it("상태 칸을 못 읽었으면 통과 + 미확인 태그", () => {
    const v = listFilter({ ...base, status: "" }, s({}));
    expect(v.pass).toBe(true);
    expect(v.tags).toContain("모집여부 미확인");
  });
});

describe("1차 필터 — 지역", () => {
  it("지역 설정이 비어 있으면 모두 통과", () => {
    expect(listFilter(base, s({ regions: [] })).pass).toBe(true);
  });
  it("구 단위로 일치하면 통과", () => {
    expect(listFilter(base, s({ regions: ["서울 마포구", "서울 서대문구"] })).pass).toBe(true);
  });
  it("시 단위('서울')로 넓게 지정하면 서울 전체 통과", () => {
    expect(listFilter(base, s({ regions: ["서울"] })).pass).toBe(true);
  });
  it("다른 지역이면 제외", () => {
    const v = listFilter({ ...base, region: "경기 과천시" }, s({ regions: ["서울"] }));
    expect(v.pass).toBe(false);
    expect(v.reasons).toContain("지역 불일치(경기 과천시)");
  });
  it("'서울 중구'는 '서울 중랑구'와 섞이지 않는다", () => {
    expect(listFilter({ ...base, region: "서울 중랑구" }, s({ regions: ["서울 중구"] })).pass).toBe(false);
  });
  it("앞뒤·중간 공백이 달라도 비교한다", () => {
    expect(listFilter({ ...base, region: "서울  마포구 " }, s({ regions: [" 서울 마포구"] })).pass).toBe(true);
  });
  it("지역 칸을 못 읽었으면 통과 + 미확인 태그", () => {
    const v = listFilter({ ...base, region: "" }, s({ regions: ["서울 마포구"] }));
    expect(v.pass).toBe(true);
    expect(v.tags).toContain("지역 미확인");
  });
});

describe("1차 필터 — 제외 키워드", () => {
  it("제목에 제외 키워드가 있으면 제외", () => {
    const v = listFilter({ ...base, title: "필라테스 강사 구인 (요가 아님)" }, s({ excludeKeywords: ["필라테스 강사"] }));
    expect(v.pass).toBe(false);
    expect(v.reasons).toContain("제외 키워드(필라테스 강사)");
  });
  it("대소문자를 가리지 않는다", () => {
    expect(listFilter({ ...base, title: "PT 겸직 강사" }, s({ excludeKeywords: ["pt"] })).pass).toBe(false);
  });
  it("빈 키워드는 무시한다", () => {
    expect(listFilter(base, s({ excludeKeywords: ["", "  "] })).pass).toBe(true);
  });
  it("없으면 통과", () => {
    expect(listFilter(base, s({ excludeKeywords: ["플라잉"] })).pass).toBe(true);
  });
});

describe("1차 필터 — 여러 사유", () => {
  it("제외 사유를 모두 모은다", () => {
    const v = listFilter(
      { ...base, status: "기간종료", region: "경기 구리시", title: "플라잉 강사" },
      s({ regions: ["서울"], excludeKeywords: ["플라잉"] }),
    );
    expect(v.reasons).toHaveLength(3);
  });
});
