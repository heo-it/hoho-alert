import { squash } from "../text.ts";

/** "서울"은 "서울 마포구"와 맞고, "서울 중구"는 "서울 중랑구"와 맞지 않는다(단어 경계 앞부분 일치). */
export function regionMatches(region: string, wanted: string[]): boolean {
  const r = squash(region);
  return wanted.some((w) => {
    const x = squash(w);
    return x !== "" && (r === x || r.startsWith(x + " "));
  });
}
