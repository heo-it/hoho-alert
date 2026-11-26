import { describe, expect, it } from "vitest";
import { formatNotification } from "../src/worker/notify/format.ts";
import type { ListItem } from "../src/worker/types.ts";

const item: ListItem = {
  srl: 40669018,
  no: 1,
  status: "진행중",
  region: "서울 마포구",
  deadline: null,
  bumpedAt: null,
  title: "금요일 저녁 두타임 선생님을 모십니다",
  author: "a",
  url: "https://www.hohoyoga.com/job_yoga/40669018",
};

describe("formatNotification", () => {
  it("제목은 [구] + 글 제목, 탭하면 원문", () => {
    const n = formatNotification(item, { pass: true, reasons: [], tags: [] }, null);
    expect(n.title).toBe("[마포구] 금요일 저녁 두타임 선생님을 모십니다");
    expect(n.url).toBe(item.url);
    expect(n.tag).toBe("posting-40669018");
  });
  it("마감일과 미확인 태그를 본문에 표시한다", () => {
    const n = formatNotification({ ...item, deadline: "2026-11-30" }, { pass: true, reasons: [], tags: ["본문 미확인"] }, null);
    expect(n.body).toBe("마감 ~11/30 · 본문 미확인");
  });
  it("제한 없음", () => {
    expect(formatNotification(item, { pass: true, reasons: [], tags: [] }, null).body).toBe("마감 제한 없음");
  });
  it("지역을 못 읽었으면 대괄호 없이", () => {
    expect(formatNotification({ ...item, region: "" }, { pass: true, reasons: [], tags: [] }, null).title).toBe(item.title);
  });
  it("추출 값이 있으면 요일·시간·급여를 앞에 표시한다", () => {
    const n = formatNotification(item, { pass: true, reasons: [], tags: [] }, {
      days: ["tue", "thu"],
      times: ["19:30"],
      slots: ["evening"],
      payPerClass: 40000,
      payText: "타임당 4만원",
      classTypes: [],
    });
    expect(n.body).toBe("화·목 19:30 · 타임당 4만원 · 마감 제한 없음");
  });
});
