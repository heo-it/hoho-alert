# hoho-alert

호호요가 [요가강사 구인 [정규 서울]](https://www.hohoyoga.com/job_yoga) 게시판에 조건에 맞는 공고가 올라오면 아이폰 홈 화면 웹앱으로 푸시 알림을 보내는 개인용 서비스입니다.

## 구성

```
[GitHub Actions 매일 08:00 KST] scripts/collect.ts ── 목록 읽기·파싱·1차 필터(·2단계: 본문 확인)
        │  /api/collector/*  (Bearer API_TOKEN)
        ▼
[Cloudflare Worker + D1] 저장·중복 제거·푸시 발송(Notifier) · 웹앱 API · 감시 cron(30분)
        ▲
[홈 화면 웹앱(PWA)] 알림 목록 · 조건 설정 · 알림 켜기 · 테스트 알림
```

- **왜 수집을 Actions에서 하나:** 호호요가 서버는 Cloudflare Worker에서 나가는 요청(`CF-Worker` 헤더가 붙음)을 403으로 막습니다. 그래서 읽기만 Actions에서 하고, 저장·알림·웹앱은 Worker에 둡니다.
- **감시:** Actions 예약 실행은 늦거나 건너뛸 수 있고, 저장소에 60일간 활동이 없으면 GitHub가 예약을 끕니다. 수집기가 26시간 넘게 연락이 없으면 Worker cron이 "수집이 멈췄어요" 푸시를 한 번 보냅니다.
- **사이트 부담:** 하루 1회. 목록 1페이지부터 읽고, 처음 보는 글이 있는 동안만 다음 페이지로(최대 8페이지), 요청 사이 1.5초, 검색·정렬 파라미터와 `listStyle=viewer` 사용 안 함(robots.txt).
- **필터 원칙:** "애매하면 보낸다". 확실히 안 맞을 때만 제외하고, 칸을 못 읽으면 통과 + "미확인" 태그.
- **첫 수집**은 알림 없이 현재 글을 기준으로만 저장합니다.
- **개인정보:** 본문 원문과 연락처는 저장하지 않습니다(2단계에서도 요일·시간·급여·수업 종류 추출 값만). 실제 사이트 저장본은 `test/fixtures/private/`(git 제외)에만 두고, 저장소에는 가짜 값으로 만든 샘플 fixture만 올립니다.

## 폴더

| 경로 | 내용 |
|---|---|
| `src/worker/collector/` | 목록 요청·파싱(`parseList`)·중복 제거·수집 흐름(`runCollect`) |
| `src/worker/filter/` | 1차 필터(모집여부·지역·제외 키워드) |
| `src/worker/notify/` | `Notifier` 인터페이스, `WebPushNotifier`(VAPID + aes128gcm), 알림 문구 |
| `src/worker/{api,collectorApi,db,auth,watchdog}.ts` | Worker API·D1·인증·감시 |
| `src/runner/` | Actions에서 도는 수집기(Worker를 원격 저장소로 씀) |
| `src/web/` | 웹앱(Vite + React), `public/sw.js`·`manifest.webmanifest` |
| `migrations/` | D1 스키마 |

## 로컬 개발

Node 22 이상(`.nvmrc`).

```bash
npm install
npm run vapid                 # .dev.vars 에 API_TOKEN·VAPID 키 생성(값은 출력하지 않음)
npm test                      # vitest
npm run build
npx wrangler d1 migrations apply hoho-alert --local --persist-to .wrangler/state
cp .dev.vars dist/hoho_alert/.dev.vars
npx wrangler dev -c dist/hoho_alert/wrangler.json --test-scheduled --persist-to .wrangler/state
```

다른 터미널에서 수집을 한 번 돌립니다(실제 호호요가에 목록 요청이 갑니다).

```bash
WORKER_URL=http://localhost:8787 API_TOKEN=$(grep ^API_TOKEN= .dev.vars | cut -d= -f2-) node scripts/collect.ts
```

감시 cron은 `curl "localhost:8787/cdn-cgi/handler/scheduled?cron=*/30+*+*+*+*"` 로 실행합니다.

## 배포

비밀 값은 직접 넣습니다(대화나 코드에 적지 않기). 아래 명령은 `.dev.vars` 의 값을 화면에 보이지 않고 넘깁니다.

```bash
npx wrangler login
npx wrangler d1 create hoho-alert          # 출력된 database_id 를 wrangler.jsonc 에 넣기
npm run db:migrate:remote
grep ^API_TOKEN= .dev.vars | cut -d= -f2- | npx wrangler secret put API_TOKEN
grep ^VAPID_PUBLIC_KEY= .dev.vars | cut -d= -f2- | npx wrangler secret put VAPID_PUBLIC_KEY
grep ^VAPID_PRIVATE_KEY= .dev.vars | cut -d= -f2- | npx wrangler secret put VAPID_PRIVATE_KEY
npm run deploy
```

GitHub 저장소 설정(수집기):

```bash
gh variable set WORKER_URL --body "https://hoho-alert.<계정>.workers.dev"
grep ^API_TOKEN= .dev.vars | cut -d= -f2- | gh secret set API_TOKEN
```

아이폰(iOS 16.4 이상): Safari로 Worker 주소 열기 → 공유 → 홈 화면에 추가 → 홈 화면 아이콘으로 열기 → 접속 토큰 입력 → 알림 설정 탭에서 "알림 켜기" → "테스트 알림 보내기".
