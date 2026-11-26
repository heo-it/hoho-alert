import type { MiddlewareHandler } from "hono";

/** 길이가 달라도 시간 차이로 새지 않게 비교한다 */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** 단일 사용자 앱 — Worker secret API_TOKEN과 같은 Bearer 토큰만 통과 */
export function bearerAuth(getToken: (env: Env) => string | undefined): MiddlewareHandler<{ Bindings: Env }> {
  return async (c, next) => {
    const expected = getToken(c.env);
    if (!expected || expected.length < 16) return c.json({ error: "서버에 API_TOKEN이 설정되지 않았습니다" }, 500);
    const got = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    if (!(await safeEqual(got, expected))) return c.json({ error: "인증 실패" }, 401);
    await next();
  };
}
