import { htmlText } from "../text.ts";
import type { ListItem } from "../types.ts";

const ORIGIN = "https://www.hohoyoga.com";

const RE_NO = /^\s*(\d+)/;
const RE_MNO = /<td class="m_no"([^>]*)>([\s\S]*?)<\/td>/g;
const RE_TITLE_ATTR = /title="([^"]*)"/;
const RE_BUMP = /\(\s*(\d{2})\.(\d{2})\.(\d{2})\s+(\d{2}):(\d{2})\s*갱신\s*\)/;
const RE_LINK = /<a href="([^"]*)" class="hx"[^>]*>([\s\S]*?)<\/a>/;
/** 1페이지는 `/job_yoga/{srl}`, 2페이지부터는 `index.php?mid=job_yoga&page=2&document_srl={srl}` */
const RE_SRL = /\/job_yoga\/(\d+)(?:[?#]|$)|[?&;]document_srl=(\d+)/;
const RE_AUTHOR = /<td class="author"[^>]*>([\s\S]*?)<\/td>/;
const RE_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 구인 게시판 목록 HTML → 행 목록.
 * 행은 `<td class="no">` 로 시작하고, 그 뒤 `td.m_no` 3칸(모집여부·지역·마감) → `td.title a.hx` → `td.author` 순서다.
 * 글 링크를 찾지 못한 행(공지 등)은 건너뛴다.
 */
export function parseList(html: string): ListItem[] {
  const items: ListItem[] = [];
  const parts = html.split('<td class="no">');
  for (let i = 1; i < parts.length; i++) {
    const end = parts[i].indexOf("</tr>");
    const row = end === -1 ? parts[i] : parts[i].slice(0, end);
    const link = RE_LINK.exec(row);
    const srlMatch = link ? RE_SRL.exec(link[1]) : null;
    if (!link || !srlMatch) continue;

    const cells = [...row.matchAll(RE_MNO)];
    const [statusCell, regionCell, deadlineCell] = cells;

    const titleAttr = deadlineCell ? RE_TITLE_ATTR.exec(deadlineCell[1])?.[1] ?? "" : "";
    const bump = deadlineCell ? RE_BUMP.exec(deadlineCell[2]) : null;

    const authorHtml = RE_AUTHOR.exec(row)?.[1] ?? "";
    const srl = Number(srlMatch[1] ?? srlMatch[2]);

    items.push({
      srl,
      no: Number(RE_NO.exec(row)?.[1] ?? 0),
      status: statusCell ? htmlText(statusCell[2]) : "",
      region: regionCell ? htmlText(regionCell[2]) : "",
      deadline: RE_DATE.test(titleAttr) ? titleAttr : null,
      bumpedAt: bump ? `20${bump[1]}-${bump[2]}-${bump[3]}T${bump[4]}:${bump[5]}:00+09:00` : null,
      title: htmlText(link[2]),
      // 작성자 칸은 "이름<br><span>(유아)</span>" 형태 — 줄바꿈 앞까지만
      author: htmlText(authorHtml.split(/<br\s*\/?>/i)[0]),
      url: `${ORIGIN}/job_yoga/${srl}`,
    });
  }
  return items;
}
