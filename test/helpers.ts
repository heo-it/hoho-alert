import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const path = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

/** 사이트 HTML에는 EUC-KR 바이트가 섞여 있어, Worker와 같은 방식(TextDecoder, 대체 문자)으로 읽는다. */
export function fixture(name: string): string {
  return new TextDecoder("utf-8").decode(readFileSync(path(name)));
}

/** test/fixtures/private/ 는 실제 사이트 저장본(git 제외). 없으면 그 테스트는 건너뛴다. */
export const hasFixture = (name: string) => existsSync(path(name));
