import { useState } from "react";
import { api } from "../api.ts";
import { fmtTime, useLoad } from "../useLoad.ts";

const DAY_KO: Record<string, string> = { mon: "월", tue: "화", wed: "수", thu: "목", fri: "금", sat: "토", sun: "일" };

export function Alerts({ onAuthError }: { onAuthError: () => void }) {
  const [all, setAll] = useState(false);
  const { data, error, loading, reload } = useLoad(() => api.postings(all), [all], onAuthError);

  return (
    <section>
      <div className="row between">
        <label className="check">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> 제외된 글도 보기
        </label>
        <button onClick={reload} disabled={loading}>
          새로고침
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {data && data.postings.length === 0 && (
        <p className="muted empty">아직 알림을 보낸 공고가 없어요. 첫 수집은 기존 글을 기준으로만 저장하고, 그 뒤 새로 올라오는 글부터 알려 드려요.</p>
      )}
      <ul className="cards">
        {data?.postings.map((p) => {
          const ex = p.extracted;
          const sched = ex ? [ex.days.map((d) => DAY_KO[d]).join("·"), ex.times.join(",")].filter(Boolean).join(" ") : "";
          return (
            <li key={p.item.srl} className={`card ${p.state}`}>
              <a href={p.item.url} target="_blank" rel="noreferrer">
                <div className="meta">
                  <span>{p.item.region || "지역 미확인"}</span>
                  <span>{p.item.deadline ? `마감 ~${p.item.deadline.slice(5)}` : "마감 제한 없음"}</span>
                  <span>{fmtTime(p.notifiedAt ?? p.firstSeenAt)}</span>
                </div>
                <div className="title">{p.item.title}</div>
                {(sched || ex?.payText) && <div className="extract">{[sched, ex?.payText].filter(Boolean).join(" · ")}</div>}
                <div className="tags">
                  {p.state === "excluded" && p.match?.reasons.map((r) => <span key={r} className="tag no">{r}</span>)}
                  {p.state === "pending" && <span className="tag">본문 확인 대기</span>}
                  {p.match?.tags.map((t) => (
                    <span key={t} className="tag warn">
                      {t}
                    </span>
                  ))}
                </div>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
