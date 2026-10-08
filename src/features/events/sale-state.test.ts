import { describe, expect, it } from "vitest";
import {
  getScheduleSaleState,
  isEventEnded,
  isOnSale,
  saleStateLabel,
} from "./sale-state";

const now = Date.parse("2026-10-02T12:00:00Z");
const schedule = (startOffsetMin: number, endOffsetMin: number) => ({
  startsAt: new Date(now + startOffsetMin * 60_000).toISOString(),
  endsAt: new Date(now + endOffsetMin * 60_000).toISOString(),
});

describe("sale-state", () => {
  it("시작 전은 판매 중, 시작 후~종료 전은 공연 중, 종료 후는 종료", () => {
    expect(getScheduleSaleState(schedule(10, 130), now)).toBe("upcoming");
    expect(getScheduleSaleState(schedule(0, 120), now)).toBe("started");
    expect(getScheduleSaleState(schedule(-30, 90), now)).toBe("started");
    expect(getScheduleSaleState(schedule(-180, -60), now)).toBe("ended");
    expect(getScheduleSaleState(schedule(-120, 0), now)).toBe("ended");
  });

  it("판매 중 여부와 라벨", () => {
    expect(isOnSale(schedule(10, 130), now)).toBe(true);
    expect(isOnSale(schedule(-1, 120), now)).toBe(false);
    expect(saleStateLabel("upcoming")).toBeNull();
    expect(saleStateLabel("started")).toBe("공연 중 · 판매 마감");
    expect(saleStateLabel("ended")).toBe("종료");
  });

  it("다음 회차가 없으면 종료된 이벤트", () => {
    expect(isEventEnded({ nextStartsAt: null })).toBe(true);
    expect(isEventEnded({ nextStartsAt: "2026-10-03T10:00:00" })).toBe(false);
  });
});
