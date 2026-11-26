import { D1Repo } from "./db.ts";
import { FanoutNotifier, type Notifier } from "./notify/types.ts";
import { SubscriptionStore, WebPushNotifier } from "./notify/webPush.ts";
import { watchdogCheck } from "./watchdog.ts";

export const log = (msg: string, data?: unknown) => console.log(JSON.stringify({ msg, data }));

export function makeNotifier(env: Env): Notifier {
  const webPush = new WebPushNotifier(
    new SubscriptionStore(env.DB),
    { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY },
    log,
  );
  // 나중에 네이티브 앱: new FanoutNotifier([webPush, new ApnsNotifier(...)])
  return new FanoutNotifier([webPush]);
}

export const ACTIONS_URL = "https://github.com/heo-it/hoho-alert/actions";

/** Worker cron: 수집기가 오래 연락이 없으면(Actions 예약 중단·실패) 한 번 알린다. 호호요가에는 요청하지 않는다. */
export async function watchdog(env: Env): Promise<void> {
  const repo = new D1Repo(env.DB);
  const now = new Date().toISOString();
  const v = watchdogCheck({ lastContactAt: await repo.getState("last_contact_at"), alertedAt: await repo.getState("watchdog_alerted_at"), now });
  if (!v.alert) return;
  await makeNotifier(env).send({
    title: "호호요가 알림: 수집이 멈췄어요",
    body: `${Math.floor(v.minutes / 60)}시간째 수집기 연락이 없어요. GitHub Actions 실행 상태를 확인해 주세요.`,
    url: ACTIONS_URL,
    tag: "watchdog",
  });
  await repo.setState("watchdog_alerted_at", now);
  log("watchdog 알림", v);
}
