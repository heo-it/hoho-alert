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

export function planCollect(p: { pageItems: number; freshOnPage: number; isFirstRun: boolean }): {
  fetchNextPage: boolean;
  notify: boolean;
} {
  if (p.isFirstRun) return { fetchNextPage: false, notify: false };
  return { fetchNextPage: p.pageItems > 0 && p.freshOnPage === p.pageItems, notify: true };
}
