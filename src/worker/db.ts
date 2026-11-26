import type { PostingRow, PostingState, Repo } from "./collector/run.ts";
import { DEFAULT_SETTINGS, normalizeSettings, type Settings } from "./settings.ts";
import type { Extracted, ListItem, Verdict } from "./types.ts";

interface PostingDb {
  srl: number;
  no: number | null;
  title: string;
  region: string;
  deadline: string | null;
  author: string;
  status: string;
  state: PostingState;
  first_seen_at: string;
  last_seen_at: string;
  bumped_at: string | null;
  extracted: string | null;
  match_result: string | null;
  notified_at: string | null;
}

const json = <T>(s: string | null): T | null => (s ? (JSON.parse(s) as T) : null);

function toRow(r: PostingDb): PostingRow {
  const item: ListItem = {
    srl: r.srl,
    no: r.no ?? 0,
    status: r.status,
    region: r.region,
    deadline: r.deadline,
    bumpedAt: r.bumped_at,
    title: r.title,
    author: r.author,
    url: `https://www.hohoyoga.com/job_yoga/${r.srl}`,
  };
  return {
    item,
    state: r.state,
    match: json<Verdict>(r.match_result),
    extracted: json<Extracted>(r.extracted),
    firstSeenAt: r.first_seen_at,
    lastSeenAt: r.last_seen_at,
    notifiedAt: r.notified_at,
  };
}

/** D1 IN (...) 바인딩 개수 제한(100)을 넘지 않게 나눈다 */
function chunks<T>(xs: T[], n = 90): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

export class D1Repo implements Repo {
  private readonly db: D1Database;
  constructor(db: D1Database) {
    this.db = db;
  }

  async getState(key: string) {
    const r = await this.db.prepare("SELECT value FROM kv_state WHERE key = ?").bind(key).first<{ value: string }>();
    return r?.value ?? null;
  }

  async setState(key: string, value: string) {
    await this.db
      .prepare(
        "INSERT INTO kv_state (key, value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET value = ?2, updated_at = ?3",
      )
      .bind(key, value, new Date().toISOString())
      .run();
  }

  async deleteState(key: string) {
    await this.db.prepare("DELETE FROM kv_state WHERE key = ?").bind(key).run();
  }

  async getSettings(): Promise<Settings> {
    const r = await this.db.prepare("SELECT data FROM settings WHERE id = 1").first<{ data: string }>();
    return r ? normalizeSettings(JSON.parse(r.data)) : { ...DEFAULT_SETTINGS };
  }

  async saveSettings(s: Settings) {
    await this.db
      .prepare("INSERT INTO settings (id, data, updated_at) VALUES (1, ?1, ?2) ON CONFLICT(id) DO UPDATE SET data = ?1, updated_at = ?2")
      .bind(JSON.stringify(s), new Date().toISOString())
      .run();
  }

  async knownSrls(srls: number[]) {
    const known = new Set<number>();
    for (const part of chunks([...new Set(srls)])) {
      const q = `SELECT srl FROM postings WHERE srl IN (${part.map(() => "?").join(",")})`;
      const { results } = await this.db.prepare(q).bind(...part).all<{ srl: number }>();
      for (const r of results) known.add(r.srl);
    }
    return known;
  }

  async touchSeen(items: ListItem[], now: string) {
    const stmt = this.db.prepare(
      "UPDATE postings SET status = ?2, deadline = ?3, bumped_at = COALESCE(?4, bumped_at), last_seen_at = ?5 WHERE srl = ?1",
    );
    await this.db.batch(items.map((i) => stmt.bind(i.srl, i.status, i.deadline, i.bumpedAt, now)));
  }

  async insertFresh(rows: Omit<PostingRow, "firstSeenAt" | "lastSeenAt" | "notifiedAt">[], now: string) {
    const stmt = this.db.prepare(
      `INSERT OR IGNORE INTO postings
        (srl, no, title, region, deadline, author, status, state, first_seen_at, last_seen_at, bumped_at, extracted, match_result)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9, ?10, ?11, ?12)`,
    );
    await this.db.batch(
      rows.map(({ item: i, state, match, extracted }) =>
        stmt.bind(
          i.srl,
          i.no,
          i.title,
          i.region,
          i.deadline,
          i.author,
          i.status,
          state,
          now,
          i.bumpedAt,
          extracted ? JSON.stringify(extracted) : null,
          match ? JSON.stringify(match) : null,
        ),
      ),
    );
  }

  async pending(limit: number) {
    const { results } = await this.db
      .prepare("SELECT * FROM postings WHERE state = 'pending' ORDER BY first_seen_at, srl LIMIT ?")
      .bind(limit)
      .all<PostingDb>();
    return results.map(toRow);
  }

  async finish(srl: number, p: Pick<PostingRow, "state" | "match" | "extracted">, notifiedAt: string | null) {
    await this.db
      .prepare("UPDATE postings SET state = ?2, match_result = ?3, extracted = ?4, notified_at = ?5 WHERE srl = ?1")
      .bind(srl, p.state, p.match ? JSON.stringify(p.match) : null, p.extracted ? JSON.stringify(p.extracted) : null, notifiedAt)
      .run();
  }

  /** 웹앱 목록: 알림 보낸 글(또는 제외된 글 포함) 최신순 */
  async listPostings(opts: { states: PostingState[]; limit: number }) {
    const q = `SELECT * FROM postings WHERE state IN (${opts.states.map(() => "?").join(",")})
               ORDER BY COALESCE(notified_at, first_seen_at) DESC, srl DESC LIMIT ?`;
    const { results } = await this.db.prepare(q).bind(...opts.states, opts.limit).all<PostingDb>();
    return results.map(toRow);
  }

  async counts() {
    const { results } = await this.db.prepare("SELECT state, COUNT(*) AS n FROM postings GROUP BY state").all<{ state: string; n: number }>();
    return Object.fromEntries(results.map((r) => [r.state, r.n]));
  }

  async allState() {
    const { results } = await this.db
      .prepare("SELECT key, value, updated_at FROM kv_state WHERE key NOT LIKE 'hoho_cookie%'")
      .all<{ key: string; value: string; updated_at: string }>();
    return Object.fromEntries(results.map((r) => [r.key, { value: r.value, updatedAt: r.updated_at }]));
  }
}
