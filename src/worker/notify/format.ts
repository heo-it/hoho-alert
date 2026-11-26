import type { Day } from "../settings.ts";
import type { Extracted, ListItem, Verdict } from "../types.ts";
import type { Notification } from "./types.ts";

const DAY_KO: Record<Day, string> = { mon: "월", tue: "화", wed: "수", thu: "목", fri: "금", sat: "토", sun: "일" };

function shortRegion(region: string): string {
  return region.trim().split(/\s+/).pop() ?? "";
}

function shortDeadline(d: string | null): string {
  if (!d) return "마감 제한 없음";
  const [, m, day] = d.split("-");
  return `마감 ~${Number(m)}/${Number(day)}`;
}

/** 예: 제목 "[마포구] 금요일 저녁 두타임…", 본문 "화·목 19:30 · 타임당 4만원 · 마감 제한 없음 · 급여 미확인" */
export function formatNotification(item: ListItem, verdict: Verdict, ex: Extracted | null): Notification {
  const region = shortRegion(item.region);
  const parts: string[] = [];
  if (ex) {
    const sched = [ex.days.map((d) => DAY_KO[d]).join("·"), ex.times.join(",")].filter(Boolean).join(" ");
    if (sched) parts.push(sched);
    if (ex.payText) parts.push(ex.payText);
  }
  parts.push(shortDeadline(item.deadline));
  parts.push(...verdict.tags);
  return {
    title: region ? `[${region}] ${item.title}` : item.title,
    body: parts.join(" · "),
    url: item.url,
    tag: `posting-${item.srl}`,
  };
}
