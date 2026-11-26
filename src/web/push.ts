import { api } from "./api.ts";

export type PushState =
  | { kind: "unsupported"; reason: string }
  | { kind: "needs-home-screen" }
  | { kind: "denied" }
  | { kind: "off" }
  | { kind: "on"; endpoint: string }
  | { kind: "stale" }; // 브라우저에는 구독이 있는데 서버에는 없음(끊김)

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.register("/sw.js");
}

export async function pushState(): Promise<PushState> {
  if (isIOS() && !isStandalone()) return { kind: "needs-home-screen" };
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
    return { kind: "unsupported", reason: "이 브라우저는 웹 푸시를 지원하지 않습니다(iOS 16.4 이상 필요)" };
  if (Notification.permission === "denied") return { kind: "denied" };
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return { kind: "off" };
  const { subscribed } = await api.checkSub(sub.endpoint);
  return subscribed ? { kind: "on", endpoint: sub.endpoint } : { kind: "stale" };
}

/** 반드시 버튼 클릭 안에서 호출(iOS는 사용자 동작이 있어야 권한 요청 가능) */
export async function enablePush(): Promise<void> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("알림 권한이 허용되지 않았습니다");
  const { vapidPublicKey } = await api.config();
  if (!vapidPublicKey) throw new Error("서버에 VAPID 공개키가 없습니다");
  const reg = await navigator.serviceWorker.ready;
  const old = await reg.pushManager.getSubscription();
  if (old) await old.unsubscribe();
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlToBytes(vapidPublicKey) });
  await api.subscribe(sub.toJSON());
}

export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await api.unsubscribe(sub.endpoint).catch(() => {});
    await sub.unsubscribe();
  }
}
