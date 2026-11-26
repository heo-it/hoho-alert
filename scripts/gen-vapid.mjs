// 로컬 개발용 비밀 값(.dev.vars)을 만든다: API_TOKEN, VAPID 키 쌍.
// 값은 화면에 출력하지 않고 .dev.vars(git 제외)에만 쓴다.
// 운영(Cloudflare)에는 README의 안내대로 직접 `wrangler secret put` 한다.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const b64url = (buf) => Buffer.from(buf).toString("base64url");
const path = ".dev.vars";
const existing = existsSync(path) ? readFileSync(path, "utf8") : "";
const has = (k) => new RegExp(`^${k}=`, "m").test(existing);

const lines = [];
if (!has("API_TOKEN")) lines.push(`API_TOKEN=${b64url(crypto.getRandomValues(new Uint8Array(32)))}`);
if (!has("VAPID_PUBLIC_KEY") || !has("VAPID_PRIVATE_KEY")) {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = await crypto.subtle.exportKey("raw", kp.publicKey);
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  lines.push(`VAPID_PUBLIC_KEY=${b64url(pub)}`, `VAPID_PRIVATE_KEY=${jwk.d}`);
}
if (lines.length === 0) {
  console.log(".dev.vars 에 이미 값이 있습니다. 새로 만들려면 해당 줄을 지우고 다시 실행하세요.");
} else {
  writeFileSync(path, (existing && !existing.endsWith("\n") ? existing + "\n" : existing) + lines.join("\n") + "\n", { mode: 0o600 });
  console.log(`.dev.vars 에 ${lines.map((l) => l.split("=")[0]).join(", ")} 를 썼습니다(값은 출력하지 않음).`);
}
