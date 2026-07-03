"use client";

import { useMemo, useState } from "react";
import { useSeatSelectionStore } from "@/providers/seat-selection-provider";
import type { SeatResponse, SeatStatus, SeatType } from "../types";

const SEAT_WIDTH = 28;
const SEAT_HEIGHT = 24;
const MAP_PADDING = 36;

type ViewBox = {
  width: number;
  height: number;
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

  const selectedSeatId = useSeatSelectionStore((state) =>
    state.scheduleId === scheduleId ? state.scheduleSeatId : null,
  );
  const selectSeat = useSeatSelectionStore((state) => state.selectSeat);
  const clearSelection = useSeatSelectionStore((state) => state.clearSelection);

  const viewBox = useMemo(() => getViewBox(seats), [seats]);
  const selectedSeat = seats.find((seat) => seat.id === selectedSeatId);

  const resetView = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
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
              className="h-auto w-full max-w-[760px]"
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
                const selected = seat.id === selectedSeatId;
                const disabled = seat.status !== "AVAILABLE";
                return (
                  <g key={seat.id}>
                    <rect
                      x={seat.x}
                      y={seat.y}
                      width={SEAT_WIDTH}
                      height={SEAT_HEIGHT}
                      rx="6"
                      fill={getSeatFill(seat.status, seat.seatType, selected)}
                      stroke={selected ? "#4f46e5" : getSeatStroke(seat.status)}
                      strokeWidth={selected ? 4 : 1.5}
                      opacity={disabled ? 0.72 : 1}
                      className={disabled ? "cursor-not-allowed" : "cursor-pointer"}
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => {
                        if (disabled) return;
                        if (selected) {
                          clearSelection();
                          return;
                        }
                        selectSeat(scheduleId, seat.id);
                      }}
                    >
                      <title>
                        {seat.section} {seat.rowName}열 {seat.seatNumber}번 ·{" "}
                        {seat.seatType} · {getStatusLabel(seat.status)}
                      </title>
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
        {selectedSeat ? (
          <div className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm">
            <p className="font-bold text-indigo-950">
              {selectedSeat.section} {selectedSeat.rowName}열{" "}
              {selectedSeat.seatNumber}번
            </p>
            <p className="mt-1 text-indigo-700">{selectedSeat.seatType}</p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-zinc-500">선택된 좌석이 없습니다.</p>
        )}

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

function getViewBox(seats: SeatResponse[]): ViewBox {
  if (seats.length === 0) return { width: 720, height: 420 };

  const maxX = Math.max(...seats.map((seat) => seat.x));
  const maxY = Math.max(...seats.map((seat) => seat.y));

  return {
    width: maxX + SEAT_WIDTH + MAP_PADDING,
    height: maxY + SEAT_HEIGHT + MAP_PADDING,
  };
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
