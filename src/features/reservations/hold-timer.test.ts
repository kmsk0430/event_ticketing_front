import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EXPIRY_RECHECK_DELAY_MS,
  formatRemainingTime,
  useHoldRemainingMs,
  useRecheckOnExpiry,
} from "./hold-timer";

describe("formatRemainingTime", () => {
  it("분:초로 표시하고 초는 올림한다", () => {
    expect(formatRemainingTime(0)).toBe("0:00");
    expect(formatRemainingTime(59_500)).toBe("1:00");
    expect(formatRemainingTime(125_000)).toBe("2:05");
    expect(formatRemainingTime(1)).toBe("0:01");
  });
});

describe("useHoldRemainingMs / useRecheckOnExpiry", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("1초마다 줄어들고 0 아래로 내려가지 않는다", () => {
    const expiry = new Date(Date.now() + 2_500).toISOString();
    const { result } = renderHook(() => useHoldRemainingMs(expiry));
    expect(result.current).toBeGreaterThan(2_000);
    act(() => vi.advanceTimersByTime(3_000));
    expect(result.current).toBe(0);
    expect(renderHook(() => useHoldRemainingMs(null)).result.current).toBe(0);
  });

  it("만료 전이 시 즉시 한 번, 스케줄러 주기 뒤 한 번 더 재조회한다", () => {
    const invalidate = vi.fn();
    const { rerender } = renderHook(
      ({ expired }) => useRecheckOnExpiry(expired, invalidate),
      {
        initialProps: { expired: false },
      },
    );
    expect(invalidate).not.toHaveBeenCalled();
    rerender({ expired: true });
    expect(invalidate).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(EXPIRY_RECHECK_DELAY_MS));
    expect(invalidate).toHaveBeenCalledTimes(2);
    act(() => vi.advanceTimersByTime(EXPIRY_RECHECK_DELAY_MS));
    expect(invalidate).toHaveBeenCalledTimes(2);
  });
});
