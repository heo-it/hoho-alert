export type Day = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type TimeSlot = "morning" | "afternoon" | "evening";

export interface Settings {
  /** 앞부분 일치 — "서울"(서울 전체), "서울 마포구". 비면 전 지역 */
  regions: string[];
  /** 제목(2단계: 제목+본문)에 하나라도 있어야 함. 비면 조건 없음 */
  includeKeywords: string[];
  /** 제목에 하나라도 있으면 제외 */
  excludeKeywords: string[];
  /** 가능한 요일. 비면 조건 없음 */
  days: Day[];
  /** 가능한 시간대. 비면 조건 없음 */
  timeSlots: TimeSlot[];
  /** 수업 1회(타임)당 최소 급여(원). null이면 조건 없음 */
  minPayPerClass: number | null;
}

export const DEFAULT_SETTINGS: Settings = {
  regions: ["서울"],
  includeKeywords: [],
  excludeKeywords: [],
  days: [],
  timeSlots: [],
  minPayPerClass: null,
};

const DAYS: Day[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const SLOTS: TimeSlot[] = ["morning", "afternoon", "evening"];

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean).slice(0, 50) : [];

/** 저장값이나 API 입력을 안전한 Settings로 맞춘다. */
export function normalizeSettings(input: unknown): Settings {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const pay = o.minPayPerClass;
  return {
    regions: strList(o.regions),
    includeKeywords: strList(o.includeKeywords),
    excludeKeywords: strList(o.excludeKeywords),
    days: strList(o.days).filter((d): d is Day => DAYS.includes(d as Day)),
    timeSlots: strList(o.timeSlots).filter((t): t is TimeSlot => SLOTS.includes(t as TimeSlot)),
    minPayPerClass: typeof pay === "number" && Number.isFinite(pay) && pay > 0 ? Math.round(pay) : null,
  };
}
