"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useHoldReservation } from "@/features/reservations/queries";
import type { HoldReservationResponse } from "@/features/reservations/types";
import { useSeatSelectionStore } from "@/providers/seat-selection-provider";
import { queryKeys } from "@/shared/api/query-keys";
import { useAuthStore } from "@/stores/auth-store";
import { SEAT_HEIGHT, SEAT_WIDTH, getViewBox } from "../seat-map-geometry";
import type { SeatResponse, SeatStatus, SeatType } from "../types";
import { getErrorMessage } from "@/shared/api/error-message";

const EMPTY_SELECTION: number[] = [];

type HeldReservationState = {
  scheduleId: number;
  reservation: HoldReservationResponse;
};

type HoldErrorState = {
  scheduleId: number;
  message: string;
};

export function SeatMap({
  scheduleId,
  seats,
}: {
  scheduleId: number;
  seats: SeatResponse[];
}) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState<{
    pointerId: number;
    x: number;
    y: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [heldReservation, setHeldReservation] =
    useState<HeldReservationState | null>(null);
  // 좌석맵을 컨테이너 안에 통째로 맞춘다. 좌석이 많아 viewBox가 세로로 길어도 처음에는 전체가 보여야 한다.
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [holdError, setHoldError] = useState<HoldErrorState | null>(null);

  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const authStatus = useAuthStore((state) => state.status);
  const holdMutation = useHoldReservation(scheduleId);

  const selectedSeatIds = useSeatSelectionStore((state) =>
    state.scheduleId === scheduleId ? state.scheduleSeatIds : EMPTY_SELECTION,
  );
  const selectSeat = useSeatSelectionStore((state) => state.selectSeat);
  const clearSelection = useSeatSelectionStore((state) => state.clearSelection);

  const viewBox = useMemo(() => getViewBox(seats), [seats]);
  const fittedSize = useMemo(() => {
    if (!containerSize) return null;
    const padding = 16;
    const scale = Math.min(
      (containerSize.width - padding * 2) / viewBox.width,
      (containerSize.height - padding * 2) / viewBox.height,
    );
    return {
      width: Math.max(1, Math.floor(viewBox.width * scale)),
      height: Math.max(1, Math.floor(viewBox.height * scale)),
    };
  }, [containerSize, viewBox]);

  useEffect(() => {
    const element = mapContainerRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setContainerSize({ width: rect.width, height: rect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const selectedSeats = seats.filter((seat) =>
    selectedSeatIds.includes(seat.id),
  );
  const activeHeldReservation =
    heldReservation?.scheduleId === scheduleId
      ? heldReservation.reservation
      : null;
  const activeHoldError =
    holdError?.scheduleId === scheduleId ? holdError.message : null;
  const heldSeatIds =
    activeHeldReservation?.scheduleSeatIds ??
    (activeHeldReservation ? [activeHeldReservation.scheduleSeatId] : []);
  const heldSeats = seats.filter((seat) => heldSeatIds.includes(seat.id));
  const remainingMs = useHoldRemainingMs(
    activeHeldReservation?.holdExpiredAt ?? null,
  );

  useEffect(() => {
    if (!activeHeldReservation) return;

    const expiresInMs = Math.max(
      0,
      new Date(activeHeldReservation.holdExpiredAt).getTime() - Date.now(),
    );

    const timeoutId = window.setTimeout(() => {
      setHeldReservation((current) =>
        current?.reservation.id === activeHeldReservation.id ? null : current,
      );
      clearSelection();
      void queryClient.invalidateQueries({
        queryKey: queryKeys.seats(scheduleId),
      });
    }, expiresInMs);

    return () => window.clearTimeout(timeoutId);
  }, [activeHeldReservation, clearSelection, queryClient, scheduleId]);

  const resetView = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const holdSelectedSeat = async () => {
    if (selectedSeats.length === 0) return;

    if (authStatus !== "authenticated") {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    setHoldError(null);

    try {
      const reservation = await holdMutation.mutateAsync({
        scheduleId,
        scheduleSeatIds: selectedSeats.map((seat) => seat.id),
      });
      setHeldReservation({ scheduleId, reservation });
      clearSelection();
      router.push(`/checkout/${reservation.id}`);
    } catch (error) {
      setHoldError({ scheduleId, message: getHoldErrorMessage(error) });
    }
  };

  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-zinc-200 px-4 py-3">
          <span className="text-sm font-bold text-zinc-900">좌석맵</span>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((value) => Math.max(0.75, value - 0.25))}
              className="h-8 w-8 rounded-lg border border-zinc-200 bg-white text-sm font-bold text-zinc-700 hover:bg-zinc-50"
              aria-label="축소"
            >
              -
            </button>
            <input
              aria-label="확대 비율"
              type="range"
              min="0.75"
              max="2.5"
              step="0.25"
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="w-28 accent-indigo-600"
            />
            <button
              type="button"
              onClick={() => setZoom((value) => Math.min(2.5, value + 0.25))}
              className="h-8 w-8 rounded-lg border border-zinc-200 bg-white text-sm font-bold text-zinc-700 hover:bg-zinc-50"
              aria-label="확대"
            >
              +
            </button>
            <button
              type="button"
              onClick={resetView}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
            >
              초기화
            </button>
          </div>
        </div>

        <div
          ref={mapContainerRef}
          className="h-[520px] touch-none overflow-hidden bg-zinc-50"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            setDragStart({
              pointerId: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              offsetX: offset.x,
              offsetY: offset.y,
            });
          }}
          onPointerMove={(event) => {
            if (!dragStart || dragStart.pointerId !== event.pointerId) return;
            setOffset({
              x: dragStart.offsetX + event.clientX - dragStart.x,
              y: dragStart.offsetY + event.clientY - dragStart.y,
            });
          }}
          onPointerUp={() => setDragStart(null)}
          onPointerCancel={() => setDragStart(null)}
        >
          <div
            className="flex h-full items-center justify-center"
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              transformOrigin: "center",
            }}
          >
            <svg
              role="img"
              aria-label="좌석 배치도"
              viewBox={`0 0 ${viewBox.width} ${viewBox.height}`}
              width={fittedSize?.width}
              height={fittedSize?.height}
              className={fittedSize ? "block" : "h-auto w-full max-w-[760px]"}
            >
              <rect
                x={viewBox.width * 0.22}
                y="10"
                width={viewBox.width * 0.56}
                height="22"
                rx="8"
                fill="#27272a"
              />
              <text
                x={viewBox.width / 2}
                y="26"
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="#ffffff"
              >
                STAGE
              </text>

              {seats.map((seat) => {
                const selected = selectedSeatIds.includes(seat.id);
                const disabled = seat.status !== "AVAILABLE";
                // 새로고침으로 사용 불가로 바뀐 좌석도 이미 선택된 상태면 해제는 허용한다.
                const clickable =
                  !holdMutation.isPending && (!disabled || selected);
                const seatLabel = `${seat.section} ${seat.rowName}열 ${seat.seatNumber}번 · ${seat.seatType} · ${formatPrice(seat.price)} · ${getStatusLabel(seat.status)}`;
                return (
                  <g key={seat.id}>
                    <rect
                      role="button"
                      aria-label={seatLabel}
                      aria-pressed={selected}
                      aria-disabled={!clickable}
                      x={seat.x}
                      y={seat.y}
                      width={SEAT_WIDTH}
                      height={SEAT_HEIGHT}
                      rx="6"
                      fill={getSeatFill(seat.status, seat.seatType, selected)}
                      stroke={selected ? "#4f46e5" : getSeatStroke(seat.status)}
                      strokeWidth={selected ? 4 : 1.5}
                      opacity={disabled ? 0.72 : 1}
                      className={
                        clickable ? "cursor-pointer" : "cursor-not-allowed"
                      }
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => {
                        if (!clickable) return;
                        selectSeat(scheduleId, seat.id);
                      }}
                    >
                      <title>{seatLabel}</title>
                    </rect>
                    <text
                      x={seat.x + SEAT_WIDTH / 2}
                      y={seat.y + 16}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill={seat.status === "AVAILABLE" ? "#18181b" : "#71717a"}
                      pointerEvents="none"
                    >
                      {seat.seatNumber}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      <aside className="rounded-xl border border-zinc-200 bg-white p-4">
        <h2 className="text-sm font-bold text-zinc-900">선택 좌석</h2>
        <p className="mt-2 text-xs text-zinc-500">
          최대 10석 · 다시 누르면 선택 해제
        </p>
        {selectedSeats.length > 0 ? (
          <div className="mt-3 space-y-2">
            {selectedSeats.map((seat) => (
              <div
                key={seat.id}
                className="rounded-lg bg-indigo-50 p-3 text-sm"
              >
                <p className="font-bold text-indigo-950">
                  {seat.section} {seat.rowName}열 {seat.seatNumber}번
                </p>
                <p className="text-indigo-700">
                  {seat.seatType} · {formatPrice(seat.price)}
                </p>
              </div>
            ))}
            <p className="font-bold">
              총 {selectedSeats.length}석 ·{" "}
              {formatPrice(
                selectedSeats.reduce((sum, seat) => sum + seat.price, 0),
              )}
            </p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-zinc-500">선택된 좌석이 없습니다.</p>
        )}

        <button
          type="button"
          onClick={holdSelectedSeat}
          disabled={
            selectedSeats.length === 0 ||
            selectedSeats.some((seat) => seat.status !== "AVAILABLE") ||
            holdMutation.isPending
          }
          className="mt-4 w-full rounded-lg bg-indigo-600 px-3 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-zinc-300"
        >
          {holdMutation.isPending ? "선점 중..." : "좌석 선점"}
        </button>

        {authStatus !== "authenticated" ? (
          <p className="mt-2 text-xs leading-5 text-zinc-500">
            좌석 선점은 로그인 후 가능합니다.
          </p>
        ) : null}

        {activeHoldError ? (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {activeHoldError}
          </div>
        ) : null}

        {activeHeldReservation && remainingMs > 0 ? (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
            <p className="font-bold text-amber-950">선점이 완료되었습니다.</p>
            <p className="mt-1 text-amber-800">
              예약 #{activeHeldReservation.id}
            </p>
            {heldSeats.map((seat) => (
              <p key={seat.id} className="mt-1 text-amber-800">
                {seat.section} {seat.rowName}열 {seat.seatNumber}번
              </p>
            ))}
            <p className="mt-2 font-semibold text-amber-950">
              남은 시간 {formatRemainingTime(remainingMs)}
            </p>
          </div>
        ) : null}

        <dl className="mt-5 grid gap-2 text-sm">
          <LegendItem color="#22c55e" label="선택 가능" />
          <LegendItem color="#facc15" label="VIP 좌석" />
          <LegendItem color="#f59e0b" label="선점 중" />
          <LegendItem color="#d4d4d8" label="예약 완료" />
        </dl>
      </aside>
    </section>
  );
}

function useHoldRemainingMs(holdExpiredAt: string | null) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!holdExpiredAt) return;

    const intervalId = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(intervalId);
  }, [holdExpiredAt]);

  if (!holdExpiredAt) return 0;
  return Math.max(0, new Date(holdExpiredAt).getTime() - now);
}

function formatRemainingTime(remainingMs: number) {
  const totalSeconds = Math.ceil(remainingMs / 1_000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function formatPrice(price: number) {
  return `${price.toLocaleString("ko-KR")}원`;
}

function getHoldErrorMessage(error: unknown) {
  return getErrorMessage(error, {
    // 좌석 충돌은 서버 문구 대신 좌석맵 맥락의 문구를 쓴다. 401·기타는 공통 문구.
    byCode: {
      SCHEDULE_SEAT_NOT_AVAILABLE:
        "이미 선점되었거나 예약된 좌석입니다. 좌석 상태를 다시 확인해 주세요.",
    },
    fallback: "좌석 선점에 실패했습니다. 잠시 후 다시 시도해 주세요.",
  });
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="h-3 w-3 rounded-sm border border-zinc-300"
        style={{ backgroundColor: color }}
      />
      <span className="text-zinc-600">{label}</span>
    </div>
  );
}

function getSeatFill(
  status: SeatStatus,
  seatType: SeatType,
  selected: boolean,
) {
  if (selected) return "#c7d2fe";
  if (status === "HOLD") return "#f59e0b";
  if (status === "RESERVED") return "#d4d4d8";
  if (seatType === "VIP") return "#facc15";
  return "#22c55e";
}

function getSeatStroke(status: SeatStatus) {
  if (status === "HOLD") return "#b45309";
  if (status === "RESERVED") return "#a1a1aa";
  return "#15803d";
}

function getStatusLabel(status: SeatStatus) {
  if (status === "AVAILABLE") return "선택 가능";
  if (status === "HOLD") return "선점 중";
  return "예약 완료";
}
