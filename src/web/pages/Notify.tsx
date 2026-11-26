import { useEffect, useState } from "react";
import { api, AuthError } from "../api.ts";
import { disablePush, enablePush, pushState, type PushState } from "../push.ts";
import { fmtTime, useLoad } from "../useLoad.ts";

export function Notify({ onAuthError, onLogout }: { onAuthError: () => void; onLogout: () => void }) {
  const [ps, setPs] = useState<PushState | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const status = useLoad(() => api.status(), [], onAuthError);

  const refresh = () => pushState().then(setPs, (e) => (e instanceof AuthError ? onAuthError() : setMsg(String(e))));
  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (f: () => Promise<string | void>) => {
    setBusy(true);
    setMsg(null);
    try {
      const m = await f();
      if (m) setMsg(m);
    } catch (e) {
      if (e instanceof AuthError) onAuthError();
      else setMsg((e as Error).message);
    } finally {
      setBusy(false);
      void refresh();
      void status.reload();
    }
  };

  const st = status.data?.state ?? {};
  const lastRun = st.last_run ? (JSON.parse(st.last_run.value) as Record<string, unknown>) : null;
  const failStreak = Number(st.fail_streak?.value ?? 0);

  return (
    <section className="form">
      <h2>푸시 알림</h2>
      {ps?.kind === "needs-home-screen" && (
        <div className="notice">
          아이폰은 홈 화면에 추가한 앱에서만 알림을 받을 수 있어요. Safari 하단의 <b>공유</b> 버튼 → <b>홈 화면에 추가</b> 후, 홈 화면 아이콘으로 다시 열어 주세요.
        </div>
      )}
      {ps?.kind === "unsupported" && <div className="notice">{ps.reason}</div>}
      {ps?.kind === "denied" && <div className="notice">알림 권한이 꺼져 있어요. 설정 → 알림 → 구인알림에서 허용해 주세요.</div>}
      {ps?.kind === "stale" && <div className="notice">알림 연결이 끊겼어요. 아래 버튼으로 다시 켜 주세요.</div>}
      {ps?.kind === "on" && <p className="ok">이 기기에서 알림이 켜져 있어요.</p>}

      {(ps?.kind === "off" || ps?.kind === "stale") && (
        <button className="primary" disabled={busy} onClick={() => run(async () => (await enablePush(), "알림을 켰어요. 테스트 알림을 보내 보세요."))}>
          알림 켜기
        </button>
      )}
      {ps?.kind === "on" && (
        <div className="row">
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await api.testPush();
                return `보냄 ${r.sent} · 실패 ${r.failed}${r.removed ? ` · 끊긴 구독 ${r.removed}건 정리` : ""}`;
              })
            }
          >
            테스트 알림 보내기
          </button>
          <button disabled={busy} onClick={() => run(async () => (await disablePush(), "알림을 껐어요."))}>
            끄기
          </button>
        </div>
      )}
      {msg && <p className="muted">{msg}</p>}

      <h2>수집 상태</h2>
      {status.data && (
        <dl className="status">
          <dt>마지막 수집</dt>
          <dd>{lastRun ? `${fmtTime(String(lastRun.at))} · 새 글 ${lastRun.fresh}건 · 알림 ${lastRun.notified}건` : "아직 없음"}</dd>
          <dt>수집기 연락</dt>
          <dd>{st.last_contact_at ? fmtTime(st.last_contact_at.value) : "아직 없음"}</dd>
          <dt>연속 실패</dt>
          <dd className={failStreak ? "error" : ""}>{failStreak ? `${failStreak}회 — ${st.last_error?.value ?? ""}` : "없음"}</dd>
          <dt>저장된 글</dt>
          <dd>
            {Object.entries(status.data.counts)
              .map(([k, v]) => `${({ baseline: "기준", excluded: "제외", pending: "대기", notified: "알림" } as Record<string, string>)[k] ?? k} ${v}`)
              .join(" · ") || "0"}
          </dd>
          <dt>구독 기기</dt>
          <dd>{status.data.subscriptions}대</dd>
          <dt>본문 확인</dt>
          <dd>{status.data.bodyCheck ? "켜짐" : "꺼짐(목록만으로 판정)"}</dd>
        </dl>
      )}
      <div className="row">
        <a className="button" href="https://github.com/heo-it/hoho-alert/actions/workflows/collect.yml" target="_blank" rel="noreferrer">
          수집 실행 기록(GitHub)
        </a>
        <button onClick={onLogout}>토큰 지우기</button>
      </div>
    </section>
  );
}
