const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

export function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, " ");
}

export function squash(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/** HTML 조각 → 화면에 보이는 한 줄 텍스트 */
export function htmlText(s: string): string {
  return squash(decodeEntities(stripTags(s)));
}
