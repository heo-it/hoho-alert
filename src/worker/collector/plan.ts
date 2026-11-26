import type { ListItem } from "../types.ts";

/** 이미 본 글번호를 빼고 처음 보는 글만 고른다. 같은 수집 안의 중복도 하나로 친다. */
export function splitNew(items: ListItem[], known: Set<number>): { fresh: ListItem[]; seen: ListItem[] } {
  const fresh: ListItem[] = [];
  const seen: ListItem[] = [];
  const counted = new Set<number>();
  for (const it of items) {
    if (counted.has(it.srl)) continue;
    counted.add(it.srl);
    (known.has(it.srl) ? seen : fresh).push(it);
  }
  return { fresh, seen };
}

/** 한 번 수집에서 읽는 최대 목록 페이지 수. 하루 1회 수집 기준, 하루치(갱신 포함 약 80건)를 넉넉히 덮는다. */
export const MAX_LIST_PAGES = 8;

/** 이번 페이지에 처음 보는 글이 있으면 그 아래에도 있을 수 있으니 다음 페이지를 읽는다. 첫 실행은 1페이지만, 알림 없이. */
export function planCollect(p: { page: number; freshOnPage: number; isFirstRun: boolean }): {
  fetchNextPage: boolean;
  notify: boolean;
} {
  if (p.isFirstRun) return { fetchNextPage: false, notify: false };
  return { fetchNextPage: p.freshOnPage > 0 && p.page < MAX_LIST_PAGES, notify: true };
}
