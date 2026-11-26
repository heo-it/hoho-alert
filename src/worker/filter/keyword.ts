/** text에 들어 있는 키워드들(대소문자 무시, 빈 값 무시) */
export function findKeywords(text: string, keywords: string[]): string[] {
  const t = text.toLowerCase();
  return keywords.map((k) => k.trim()).filter((k) => k !== "" && t.includes(k.toLowerCase()));
}
