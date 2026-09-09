import { describe, expect, it } from "vitest";
import { hasShowtimePassed } from "./payment-summary-card";

describe("hasShowtimePassed", () => {
  const now = new Date("2026-09-09T19:00:00+09:00");

  it("회차 시작 전이면 지나지 않았다", () => {
    expect(hasShowtimePassed("2026-09-09T19:00:01+09:00", now)).toBe(false);
  });

  it("회차 시작 시각과 같은 순간부터 지난 것으로 본다", () => {
    expect(hasShowtimePassed("2026-09-09T19:00:00+09:00", now)).toBe(true);
    expect(hasShowtimePassed("2026-09-09T18:00:00+09:00", now)).toBe(true);
  });

  it("시작 시각이 없거나 해석할 수 없으면 서버 판정에 맡기기 위해 false를 준다", () => {
    expect(hasShowtimePassed(null, now)).toBe(false);
    expect(hasShowtimePassed("not-a-date", now)).toBe(false);
  });
});
