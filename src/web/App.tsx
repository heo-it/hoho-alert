import { useState } from "react";
import { getToken, setToken } from "./api.ts";
import { Alerts } from "./pages/Alerts.tsx";
import { Notify } from "./pages/Notify.tsx";
import { SettingsPage } from "./pages/Settings.tsx";

type Tab = "alerts" | "settings" | "notify";
const TABS: { id: Tab; label: string }[] = [
  { id: "alerts", label: "알림 목록" },
  { id: "settings", label: "조건" },
  { id: "notify", label: "알림 설정" },
];

export function App() {
  const [token, setTok] = useState(getToken());
  const [tab, setTab] = useState<Tab>("alerts");

  if (!token) return <TokenGate onSave={(t) => (setToken(t), setTok(t))} />;
  const logout = () => (setToken(null), setTok(null));

  return (
    <div className="app">
      <header className="top">
        <h1>호호요가 구인 알림</h1>
      </header>
      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
      <main>
        {tab === "alerts" && <Alerts onAuthError={logout} />}
        {tab === "settings" && <SettingsPage onAuthError={logout} />}
        {tab === "notify" && <Notify onAuthError={logout} onLogout={logout} />}
      </main>
    </div>
  );
}

function TokenGate({ onSave }: { onSave: (t: string) => void }) {
  const [v, setV] = useState("");
  return (
    <div className="app gate">
      <h1>호호요가 구인 알림</h1>
      <p className="muted">처음 한 번만 접속 토큰을 입력하세요. 터미널에서 만든 API_TOKEN 값입니다.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (v.trim()) onSave(v.trim());
        }}
      >
        <input type="password" autoComplete="off" placeholder="접속 토큰" value={v} onChange={(e) => setV(e.target.value)} />
        <button className="primary" type="submit">
          저장
        </button>
      </form>
    </div>
  );
}
