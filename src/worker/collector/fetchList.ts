import type { FetchPage, ListSession } from "./run.ts";

export const ORIGIN = "https://www.hohoyoga.com";
export const LIST_URL = `${ORIGIN}/job_yoga`;
/** 2페이지부터는 이 주소만 동작한다(`/job_yoga?page=2`는 1페이지를 돌려줌). 1페이지 쿠키와 Referer가 없으면 `/`로 리다이렉트된다. */
export const pageUrl = (page: number) => `${ORIGIN}/index.php?mid=job_yoga&page=${page}`;
export const USER_AGENT = "Mozilla/5.0 (compatible; hoho-alert/0.1; personal job alert, once a day)";

/** Set-Cookie 들을 기존 Cookie 헤더에 합친다(이름이 같으면 덮어씀). */
export function mergeCookies(prev: string | undefined, setCookies: string[]): string | undefined {
  const jar = new Map<string, string>();
  for (const kv of (prev ?? "").split(/;\s*/)) {
    const i = kv.indexOf("=");
    if (i > 0) jar.set(kv.slice(0, i), kv.slice(i + 1));
  }
  for (const sc of setCookies) {
    const first = sc.split(";")[0];
    const i = first.indexOf("=");
    if (i <= 0) continue;
    const name = first.slice(0, i).trim();
    const value = first.slice(i + 1).trim();
    if (value === "" || value.toLowerCase() === "deleted") jar.delete(name);
    else jar.set(name, value);
  }
  return jar.size ? [...jar].map(([k, v]) => `${k}=${v}`).join("; ") : undefined;
}

export function fetchListPage(fetcher: typeof fetch = fetch): FetchPage {
  return async (page: number, session: ListSession) => {
    const headers: Record<string, string> = {
      "User-Agent": USER_AGENT,
      Accept: "text/html",
      "Accept-Language": "ko-KR,ko;q=0.9",
    };
    if (session.cookie) headers.Cookie = session.cookie;
    if (page > 1) headers.Referer = LIST_URL;
    const res = await fetcher(page === 1 ? LIST_URL : pageUrl(page), { headers, redirect: "manual" });
    session.cookie = mergeCookies(session.cookie, res.headers.getSetCookie?.() ?? []);
    if (res.status !== 200) throw new Error(`목록 ${page}페이지 HTTP ${res.status}`);
    return await res.text();
  };
}
