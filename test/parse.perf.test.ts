import { expect, it } from "vitest";
import { parseList } from "../src/worker/collector/parseList.ts";
import { fixture, hasFixture } from "./helpers.ts";

// 실제 페이지 크기(약 260KB)로 파싱 비용을 본다. 수집은 GitHub Actions에서 돌지만, 무거워지면 알아채도록 남겨 둔다.
it.skipIf(!hasFixture("private/job_yoga_list.html"))("목록 1페이지 파싱이 평균 10ms보다 훨씬 빠르다", () => {
  const html = fixture("private/job_yoga_list.html");
  for (let i = 0; i < 20; i++) parseList(html);
  const n = 100;
  const t = performance.now();
  for (let i = 0; i < n; i++) parseList(html);
  const avg = (performance.now() - t) / n;
  console.log(`parseList ${(html.length / 1024).toFixed(0)}KB → ${avg.toFixed(2)}ms/회`);
  expect(avg).toBeLessThan(10);
});
