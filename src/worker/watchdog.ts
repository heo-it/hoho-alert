/** 수집기가 이 시간 넘게 연락이 없으면 알린다. GitHub 예약 실행은 늦거나 건너뛰기도 해서 넉넉히 잡는다. */
export const STALE_MINUTES = 60;

export function watchdogCheck(p: { lastContactAt: string | null; alertedAt: string | null; now: string }): { alert: false } | { alert: true; minutes: number } {
  if (!p.lastContactAt || p.alertedAt) return { alert: false };
  const minutes = Math.floor((Date.parse(p.now) - Date.parse(p.lastContactAt)) / 60_000);
  return minutes > STALE_MINUTES ? { alert: true, minutes } : { alert: false };
}
