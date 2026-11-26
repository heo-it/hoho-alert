import { describe, expect, it } from "vitest";
import { watchdogCheck } from "../src/worker/watchdog.ts";

const now = "2026-11-26T12:00:00.000Z";
const ago = (min: number) => new Date(Date.parse(now) - min * 60_000).toISOString();

describe("watchdogCheck — 수집기(GitHub Actions)가 멈췄는지", () => {
  it("하루 1회 수집이라, 지연을 감안한 26시간 안에 연락이 있으면 조용히 있는다", () => {
    expect(watchdogCheck({ lastContactAt: ago(25 * 60), alertedAt: null, now })).toEqual({ alert: false });
  });
  it("26시간 넘게 연락이 없으면 알린다", () => {
    expect(watchdogCheck({ lastContactAt: ago(26 * 60 + 1), alertedAt: null, now })).toEqual({ alert: true, minutes: 26 * 60 + 1 });
  });
  it("이미 알린 뒤에는 다시 알리지 않는다(연락이 다시 오면 hello가 표시를 지운다)", () => {
    expect(watchdogCheck({ lastContactAt: ago(300), alertedAt: ago(200), now })).toEqual({ alert: false });
  });
  it("한 번도 연락이 없었으면(설정 전) 알리지 않는다", () => {
    expect(watchdogCheck({ lastContactAt: null, alertedAt: null, now })).toEqual({ alert: false });
  });
});
