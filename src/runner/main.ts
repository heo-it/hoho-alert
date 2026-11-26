import { fetchListPage } from "../worker/collector/fetchList.ts";
import { runCollect, type Enricher } from "../worker/collector/run.ts";
import { RemoteNotifier, RemoteRepo, WorkerClient } from "./remote.ts";

const log = (msg: string, data?: unknown) => console.log(`[collect] ${msg}`, data === undefined ? "" : JSON.stringify(data));
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface RunnerEnv {
  WORKER_URL?: string;
  API_TOKEN?: string;
  HOHO_USER_ID?: string;
  HOHO_PASSWORD?: string;
}

/** 2단계 본문 확인기를 만드는 자리(계정 값이 없으면 1차 결과로만 알림) */
export type MakeEnricher = (env: RunnerEnv, repo: RemoteRepo, client: WorkerClient) => Enricher | undefined;

export async function main(env: RunnerEnv, makeEnricher: MakeEnricher = () => undefined): Promise<number> {
  if (!env.WORKER_URL || !env.API_TOKEN) {
    console.error("WORKER_URL, API_TOKEN 환경변수가 필요합니다");
    return 2;
  }
  const client = new WorkerClient(env.WORKER_URL, env.API_TOKEN);
  await client.post("/hello", {});
  const repo = new RemoteRepo(client);
  const started = Date.now();
  const result = await runCollect({
    repo,
    notifier: new RemoteNotifier(client),
    fetchPage: fetchListPage(),
    sleep,
    now: () => new Date().toISOString(),
    enricher: makeEnricher(env, repo, client),
    log,
  });
  await repo.setState("last_run", JSON.stringify({ at: new Date().toISOString(), ms: Date.now() - started, ...result }));
  log("완료", result);
  // 사이트 쪽 실패는 Worker에 기록·알림까지 했으므로 Actions 실행은 성공으로 끝낸다(실패 메일 폭주 방지).
  return 0;
}
