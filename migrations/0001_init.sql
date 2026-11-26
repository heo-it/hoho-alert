-- 공고. 본문 원문·연락처는 저장하지 않는다(extracted에는 요일·시간·급여·수업 종류만).
CREATE TABLE postings (
  srl            INTEGER PRIMARY KEY,           -- 글번호(document_srl)
  no             INTEGER,
  title          TEXT NOT NULL,
  region         TEXT NOT NULL DEFAULT '',
  deadline       TEXT,                          -- YYYY-MM-DD, NULL=제한 없음
  author         TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT '',      -- 진행중/기간종료
  state          TEXT NOT NULL,                 -- baseline/excluded/pending/notified
  first_seen_at  TEXT NOT NULL,
  last_seen_at   TEXT NOT NULL,
  bumped_at      TEXT,
  extracted      TEXT,                          -- JSON
  match_result   TEXT,                          -- JSON {pass,reasons,tags}
  notified_at    TEXT
);
CREATE INDEX postings_state ON postings(state, first_seen_at);
CREATE INDEX postings_first_seen ON postings(first_seen_at DESC);

CREATE TABLE settings (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  data        TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE push_subscriptions (
  endpoint    TEXT PRIMARY KEY,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  user_agent  TEXT,
  created_at  TEXT NOT NULL,
  last_ok_at  TEXT
);

-- 수집 상태(initialized, fail_streak, last_error, …)와 2단계 세션 쿠키
CREATE TABLE kv_state (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
