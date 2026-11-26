import { useEffect, useState } from "react";
import type { Day, Settings, TimeSlot } from "../../worker/settings.ts";
import { api, AuthError } from "../api.ts";
import { useLoad } from "../useLoad.ts";

const DAYS: [Day, string][] = [
  ["mon", "월"],
  ["tue", "화"],
  ["wed", "수"],
  ["thu", "목"],
  ["fri", "금"],
  ["sat", "토"],
  ["sun", "일"],
];
const SLOTS: [TimeSlot, string][] = [
  ["morning", "오전(~12시)"],
  ["afternoon", "오후(12~18시)"],
  ["evening", "저녁(18시~)"],
];

const toLines = (xs: string[]) => xs.join("\n");
const fromLines = (s: string) =>
  s
    .split(/[\n,]/)
    .map((x) => x.trim())
    .filter(Boolean);

export function SettingsPage({ onAuthError }: { onAuthError: () => void }) {
  const { data, error } = useLoad(() => api.settings(), [], onAuthError);
  const [form, setForm] = useState<{ regions: string; include: string; exclude: string; days: Day[]; slots: TimeSlot[]; pay: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (data)
      setForm({
        regions: toLines(data.regions),
        include: toLines(data.includeKeywords),
        exclude: toLines(data.excludeKeywords),
        days: data.days,
        slots: data.timeSlots,
        pay: data.minPayPerClass ? String(data.minPayPerClass / 10000) : "",
      });
  }, [data]);

  if (error) return <p className="error">{error}</p>;
  if (!form) return <p className="muted">불러오는 중…</p>;

  const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const save = async () => {
    const pay = Number(form.pay);
    const s: Settings = {
      regions: fromLines(form.regions),
      includeKeywords: fromLines(form.include),
      excludeKeywords: fromLines(form.exclude),
      days: form.days,
      timeSlots: form.slots,
      minPayPerClass: form.pay.trim() && pay > 0 ? Math.round(pay * 10000) : null,
    };
    try {
      await api.saveSettings(s);
      setMsg("저장했어요. 다음 수집부터 적용됩니다.");
    } catch (e) {
      if (e instanceof AuthError) onAuthError();
      else setMsg((e as Error).message);
    }
  };

  return (
    <section className="form">
      <p className="muted">
        애매한 공고는 보내는 쪽으로 판정해요. 확실히 안 맞을 때만 제외합니다. 포함 키워드·요일·시간대·급여는 본문 확인(2단계)을 켠 뒤부터 적용돼요.
      </p>

      <label>
        지역 <small>한 줄에 하나 · "서울"이면 서울 전체, "서울 마포구"처럼 구 단위 · 비우면 전 지역</small>
        <textarea rows={3} value={form.regions} onChange={(e) => setForm({ ...form, regions: e.target.value })} />
      </label>

      <label>
        제외 키워드 <small>제목에 하나라도 있으면 제외</small>
        <textarea rows={2} value={form.exclude} onChange={(e) => setForm({ ...form, exclude: e.target.value })} />
      </label>

      <label>
        포함 키워드 <small>제목+본문에 하나 이상 있어야 통과</small>
        <textarea rows={2} value={form.include} onChange={(e) => setForm({ ...form, include: e.target.value })} />
      </label>

      <fieldset>
        <legend>
          가능한 요일 <small>비우면 조건 없음</small>
        </legend>
        <div className="chips">
          {DAYS.map(([d, ko]) => (
            <button type="button" key={d} className={form.days.includes(d) ? "chip on" : "chip"} onClick={() => setForm({ ...form, days: toggle(form.days, d) })}>
              {ko}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>
          가능한 시간대 <small>비우면 조건 없음</small>
        </legend>
        <div className="chips">
          {SLOTS.map(([t, ko]) => (
            <button type="button" key={t} className={form.slots.includes(t) ? "chip on" : "chip"} onClick={() => setForm({ ...form, slots: toggle(form.slots, t) })}>
              {ko}
            </button>
          ))}
        </div>
      </fieldset>

      <label>
        수업 1회(타임)당 최소 급여 <small>만원 · 비우면 조건 없음</small>
        <input inputMode="decimal" value={form.pay} onChange={(e) => setForm({ ...form, pay: e.target.value })} placeholder="예: 3.5" />
      </label>

      <button className="primary" onClick={save}>
        저장
      </button>
      {msg && <p className="muted">{msg}</p>}
    </section>
  );
}
