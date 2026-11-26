/** 알림 한 건. 채널(Web Push, 나중에 APNs)과 무관한 형태. */
export interface Notification {
  title: string;
  body: string;
  /** 탭하면 열 주소 */
  url: string;
  /** 같은 tag의 알림은 기기에서 하나로 합쳐진다 */
  tag?: string;
}

export interface SendReport {
  sent: number;
  /** 만료(404/410)로 지운 구독 수 */
  removed: number;
  failed: number;
}

/** 알림 발송부. 지금은 WebPushNotifier, 나중에 ApnsNotifier를 같은 인터페이스로 붙인다. */
export interface Notifier {
  send(n: Notification): Promise<SendReport>;
}

/** 여러 채널로 동시에 보낸다. */
export class FanoutNotifier implements Notifier {
  private readonly notifiers: Notifier[];
  constructor(notifiers: Notifier[]) {
    this.notifiers = notifiers;
  }
  async send(n: Notification): Promise<SendReport> {
    const reports = await Promise.all(this.notifiers.map((x) => x.send(n)));
    return reports.reduce((a, b) => ({ sent: a.sent + b.sent, removed: a.removed + b.removed, failed: a.failed + b.failed }), {
      sent: 0,
      removed: 0,
      failed: 0,
    });
  }
}
