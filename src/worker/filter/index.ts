import type { Settings } from "../settings.ts";
import type { ListItem, Verdict } from "../types.ts";
import { findKeywords } from "./keyword.ts";
import { regionMatches } from "./region.ts";

const OPEN = "진행중";

/**
 * 1차 필터 — 목록 칸만으로 판정한다. 원칙은 "애매하면 보낸다":
 * 확실히 안 맞을 때만 제외하고, 칸을 못 읽었으면 통과시키되 미확인 태그를 붙인다.
 */
export function listFilter(item: ListItem, s: Settings): Verdict {
  const reasons: string[] = [];
  const tags: string[] = [];

  if (item.status === "") tags.push("모집여부 미확인");
  else if (item.status !== OPEN) reasons.push(`모집 종료(${item.status})`);

  if (s.regions.length > 0) {
    if (item.region === "") tags.push("지역 미확인");
    else if (!regionMatches(item.region, s.regions)) reasons.push(`지역 불일치(${item.region})`);
  }

  for (const k of findKeywords(item.title, s.excludeKeywords)) reasons.push(`제외 키워드(${k})`);

  return { pass: reasons.length === 0, reasons, tags };
}
