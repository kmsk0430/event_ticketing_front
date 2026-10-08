"use client";

import { useMemo, useRef, useState } from "react";
import { getViewBox, SEAT_HEIGHT, SEAT_WIDTH } from "../seat-map-geometry";
import type { SeatResponse } from "../types";

export function AdminPriceSeatMap({
  seats,
  selectedSeatIds,
  section,
  onSelect,
  onRangeSelect,
  onClear,
  disabled = false,
}: {
  seats: SeatResponse[];
  selectedSeatIds: number[];
  section: string;
  onSelect: (seat: SeatResponse, additive: boolean) => void;
  onRangeSelect: (ids: number[], additive: boolean) => void;
  onClear: () => void;
  disabled?: boolean;
}) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [mode, setMode] = useState<"select" | "pan">("select");
  const contentRef = useRef<SVGGElement>(null);
  const [marquee, setMarquee] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const toPoint = (event: { clientX: number; clientY: number }) => {
    const matrix = contentRef.current?.getScreenCTM?.();
    if (!matrix || typeof DOMPoint === "undefined") return null;
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse(),
    );
  };
  const drag = useRef<{
    pointerId: number;
    x: number;
    y: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
    additive: boolean;
    startPoint: { x: number; y: number } | null;
    endPoint: { x: number; y: number } | null;
  } | null>(null);
  const suppressClick = useRef(false);
  const bounds = getViewBox(seats);
  const width = bounds.width + 64;
  const height = bounds.height;
  const rows = useMemo(() => {
    const groups = new Map<string, SeatResponse[]>();
    for (const seat of seats) {
      const key = `${seat.section}\u0000${seat.rowName}`;
      groups.set(key, [...(groups.get(key) ?? []), seat]);
    }
    return [...groups.values()].map((group) => ({
      key: `${group[0].section}\u0000${group[0].rowName}`,
      label: `${group[0].section} · ${group[0].rowName}열`,
      x: Math.min(...group.map((s) => s.x)) - 8,
      y: Math.min(...group.map((s) => s.y)) + 16,
    }));
  }, [seats]);
  const controlClass =
    "rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 disabled:opacity-40";
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 p-3">
        <h2 className="mr-auto text-sm font-bold text-zinc-900">좌석별 가격</h2>
        <button
          type="button"
          className={`${controlClass} aria-pressed:border-indigo-600 aria-pressed:bg-indigo-600 aria-pressed:text-white`}
          aria-pressed={mode === "select"}
          onClick={() => setMode("select")}
        >
          선택 모드
        </button>
        <button
          type="button"
          className={`${controlClass} aria-pressed:border-indigo-600 aria-pressed:bg-indigo-600 aria-pressed:text-white`}
          aria-pressed={mode === "pan"}
          onClick={() => setMode("pan")}
        >
          이동 모드
        </button>
        <button
          type="button"
          className={controlClass}
          disabled={disabled || selectedSeatIds.length === 0}
          onClick={onClear}
        >
          선택 해제 ({selectedSeatIds.length}석)
        </button>
        <button
          type="button"
          className={controlClass}
          aria-label="축소"
          disabled={zoom <= 1}
          onClick={() => setZoom((value) => Math.max(1, value - 0.5))}
        >
          −
        </button>
        <span className="w-12 text-center text-xs tabular-nums text-zinc-600">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          className={controlClass}
          aria-label="확대"
          disabled={zoom >= 4}
          onClick={() => setZoom((value) => Math.min(4, value + 0.5))}
        >
          +
        </button>
        <button
          type="button"
          className={controlClass}
          onClick={() => {
            setZoom(1);
            setOffset({ x: 0, y: 0 });
          }}
        >
          전체 보기
        </button>
      </div>
      <p className="px-4 pt-3 text-xs text-zinc-500">
        클릭 선택 · Shift/⌘/Ctrl+클릭 추가·해제 · 빈 곳 드래그 범위 선택 · 이동
        모드에서 드래그로 화면 이동
      </p>
      <svg
        role="img"
        aria-label="관리자 좌석 가격 배치도"
        viewBox={`-64 0 ${width} ${height}`}
        className={`block h-[420px] w-full touch-none select-none bg-zinc-50 sm:h-[520px] ${mode === "pan" ? "cursor-grab active:cursor-grabbing" : "cursor-crosshair"}`}
        onPointerDown={(event) => {
          if (event.button !== 0 || disabled) return;
          suppressClick.current = false;
          if (
            mode === "select" &&
            (event.target as Element).closest('[role="button"]')
          )
            return;
          drag.current = {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            offsetX: offset.x,
            offsetY: offset.y,
            moved: false,
            additive: event.shiftKey || event.metaKey || event.ctrlKey,
            startPoint: toPoint(event),
            endPoint: toPoint(event),
          };
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start || start.pointerId !== event.pointerId) return;
          const dx = event.clientX - start.x,
            dy = event.clientY - start.y;
          if (!start.moved && Math.hypot(dx, dy) < 5) return;
          start.moved = true;
          suppressClick.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          if (mode === "select") {
            const point = toPoint(event);
            start.endPoint = point;
            if (point && start.startPoint)
              setMarquee({
                x1: start.startPoint.x,
                y1: start.startPoint.y,
                x2: point.x,
                y2: point.y,
              });
            return;
          }
          const rect = event.currentTarget.getBoundingClientRect();
          const scale = Math.min(rect.width / width, rect.height / height);
          setOffset({
            x: start.offsetX + dx / scale,
            y: start.offsetY + dy / scale,
          });
        }}
        onPointerUp={() => {
          const start = drag.current;
          if (start && mode === "select") {
            if (start.moved && start.startPoint && start.endPoint) {
              onRangeSelect(
                seatsInPriceRect(seats, {
                  x1: start.startPoint.x,
                  y1: start.startPoint.y,
                  x2: start.endPoint.x,
                  y2: start.endPoint.y,
                }).map((seat) => seat.id),
                start.additive,
              );
            } else if (!start.additive) onClear();
          }
          drag.current = null;
          setMarquee(null);
        }}
        onPointerCancel={() => {
          drag.current = null;
          suppressClick.current = true;
          setMarquee(null);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
          setMarquee(null);
        }}
      >
        <g
          ref={contentRef}
          transform={`translate(${offset.x} ${offset.y}) translate(${bounds.width / 2} ${height / 2}) scale(${zoom}) translate(${-bounds.width / 2} ${-height / 2})`}
        >
          <rect
            x={bounds.width * 0.22}
            y={10}
            width={bounds.width * 0.56}
            height={22}
            rx={8}
            fill="#27272a"
          />
          <text
            x={bounds.width / 2}
            y={26}
            textAnchor="middle"
            fontSize={12}
            fontWeight={700}
            fill="white"
          >
            STAGE
          </text>
          {rows.map((row) => (
            <text
              key={row.key}
              x={row.x}
              y={row.y}
              textAnchor="end"
              fontSize={9}
              fill="#52525b"
              pointerEvents="none"
            >
              {row.label}
            </text>
          ))}
          {seats.map((seat) => {
            const selected = selectedSeatIds.includes(seat.id);
            const seatDisabled = disabled || seat.status !== "AVAILABLE";
            const label = `${seat.section} ${seat.rowName}열 ${seat.seatNumber}번 · ${seat.price.toLocaleString("ko-KR")}원 · ${disabled ? (seat.status === "HOLD" ? "선점 중" : "예약 완료") : "판매 가능"}`;
            return (
              <g key={seat.id}>
                <rect
                  role="button"
                  aria-label={label}
                  aria-pressed={selected}
                  aria-disabled={seatDisabled}
                  tabIndex={seatDisabled ? -1 : 0}
                  x={seat.x}
                  y={seat.y}
                  width={SEAT_WIDTH}
                  height={SEAT_HEIGHT}
                  rx={6}
                  fill={
                    selected
                      ? "#c7d2fe"
                      : seat.status === "HOLD"
                        ? "#f59e0b"
                        : seat.status === "RESERVED"
                          ? "#d4d4d8"
                          : seat.seatType === "VIP"
                            ? "#facc15"
                            : "#22c55e"
                  }
                  stroke={
                    selected
                      ? "#4f46e5"
                      : seat.section === section
                        ? "#4338ca"
                        : "#71717a"
                  }
                  strokeWidth={selected ? 3 : seat.section === section ? 2 : 1}
                  opacity={disabled ? 0.65 : 1}
                  className={
                    seatDisabled ? "cursor-not-allowed" : "cursor-pointer"
                  }
                  onClick={(event) => {
                    if (
                      !seatDisabled &&
                      mode === "select" &&
                      (!suppressClick.current || event.detail === 0)
                    )
                      onSelect(
                        seat,
                        event.shiftKey || event.metaKey || event.ctrlKey,
                      );
                  }}
                  onKeyDown={(event) => {
                    if (
                      !seatDisabled &&
                      (event.key === "Enter" || event.key === " ")
                    ) {
                      event.preventDefault();
                      onSelect(
                        seat,
                        event.shiftKey || event.metaKey || event.ctrlKey,
                      );
                    }
                  }}
                >
                  <title>{label}</title>
                </rect>
                <text
                  x={seat.x + SEAT_WIDTH / 2}
                  y={seat.y + 16}
                  textAnchor="middle"
                  fontSize={9}
                  fontWeight={700}
                  fill="#18181b"
                  pointerEvents="none"
                >
                  {seat.seatNumber}
                </text>
              </g>
            );
          })}
          {marquee && (
            <rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill="#6366f133"
              stroke="#4f46e5"
              strokeWidth={1 / zoom}
              pointerEvents="none"
            />
          )}
        </g>
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-zinc-200 px-4 py-3 text-xs text-zinc-600">
        <span>🟢 일반 · 판매 가능</span>
        <span>🟡 VIP · 판매 가능</span>
        <span>🟠 선점 중 · 변경 제외</span>
        <span>⚪ 예약 완료 · 변경 제외</span>
        <span>보라색 테두리 · 선택 구역 / 선택 좌석</span>
      </div>
    </div>
  );
}

export function seatsInPriceRect(
  seats: SeatResponse[],
  rect: { x1: number; y1: number; x2: number; y2: number },
) {
  const left = Math.min(rect.x1, rect.x2),
    right = Math.max(rect.x1, rect.x2);
  const top = Math.min(rect.y1, rect.y2),
    bottom = Math.max(rect.y1, rect.y2);
  return seats.filter(
    (seat) =>
      seat.status === "AVAILABLE" &&
      seat.x + SEAT_WIDTH >= left &&
      seat.x <= right &&
      seat.y + SEAT_HEIGHT >= top &&
      seat.y <= bottom,
  );
}
