"use client";

import { useEffect, useRef, useState } from "react";

// 백엔드 만료 스케줄러 주기(30초)보다 조금 길게. 만료 직후 한 번, 스케줄러가 돈 뒤 한 번 더 서버 상태를 맞춘다.
export const EXPIRY_RECHECK_DELAY_MS = 35_000;

// 1초마다 갱신되는 현재 시각(ms). 훅 인스턴스마다 interval이 하나씩 돈다. 판정과 재조회를 같은 틱으로 묶으려면 한 컴포넌트에서 한 번만 쓴다.
export function useNow(intervalMs = 1_000, enabled = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs, enabled]);
  return now;
}

// 선점 만료까지 남은 밀리초. 0 아래로는 내려가지 않는다.
export function useHoldRemainingMs(holdExpiredAt: string | null) {
  const now = useNow(1_000, holdExpiredAt !== null);
  if (!holdExpiredAt) return 0;
  return Math.max(0, new Date(holdExpiredAt).getTime() - now);
}

export function formatRemainingTime(remainingMs: number) {
  const totalSeconds = Math.ceil(remainingMs / 1_000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/**
 * 만료 시점에 서버 상태를 다시 맞추는 effect. 만료 직후 한 번 무효화하면 스케줄러가 아직 안 돌아
 * 같은 HOLD를 돌려받으므로, 스케줄러 주기만큼 지난 뒤 한 번 더 무효화한다.
 */
export function useRecheckOnExpiry(expired: boolean, invalidate: () => void) {
  // 호출마다 새 함수가 와도 최신 콜백을 쓰고, effect는 만료 전이(expired)에만 반응한다.
  const latest = useRef(invalidate);
  useEffect(() => {
    latest.current = invalidate;
  });
  useEffect(() => {
    if (!expired) return;
    latest.current();
    const id = window.setTimeout(
      () => latest.current(),
      EXPIRY_RECHECK_DELAY_MS,
    );
    return () => window.clearTimeout(id);
  }, [expired]);
}
