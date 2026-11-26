// wrangler types가 만들지 않는 선택 비밀 값(2단계). 없으면 본문 확인 없이 1차 결과로 보낸다.
interface __BaseEnv_Env {
  HOHO_USER_ID?: string;
  HOHO_PASSWORD?: string;
}
