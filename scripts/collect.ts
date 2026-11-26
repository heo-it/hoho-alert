// GitHub Actions(또는 로컬)에서 실행: node scripts/collect.ts
// 필요한 환경변수: WORKER_URL, API_TOKEN (2단계: HOHO_USER_ID, HOHO_PASSWORD)
import { main } from "../src/runner/main.ts";

process.exitCode = await main(process.env).catch((e) => {
  console.error("[collect] 실패", e);
  return 1;
});
