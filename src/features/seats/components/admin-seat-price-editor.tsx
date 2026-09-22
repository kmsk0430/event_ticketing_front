"use client";

import { useMemo, useState } from "react";
import { useUpdateSeatPrice, useUpdateSectionPrice } from "../queries";
import type { SeatResponse, SeatStatus, SeatType } from "../types";
import { getAdminErrorMessage } from "@/shared/api/error-message";

const SEAT_WIDTH = 28;
const SEAT_HEIGHT = 24;
const MAP_PADDING = 36;

type Notice = { tone: "success" | "error"; message: string } | null;

export function AdminSeatPriceEditor({
  scheduleId,
  seats,
}: {
  scheduleId: number;
  seats: SeatResponse[];
}) {
  const [selectedSeatId, setSelectedSeatId] = useState<number | null>(null);
  const [section, setSection] = useState("");
  const [sectionPrice, setSectionPrice] = useState("");
  const [seatPrice, setSeatPrice] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const sectionMutation = useUpdateSectionPrice(scheduleId);
  const seatMutation = useUpdateSeatPrice(scheduleId);
  const sections = useMemo(
    () => [...new Set(seats.map((seat) => seat.section))].sort(),
    [seats],
  );
  const activeSection = sections.includes(section)
    ? section
    : (sections[0] ?? "");
  const selectedSeat = seats.find((seat) => seat.id === selectedSeatId) ?? null;
  const viewBox = getViewBox(seats);

  const submitSectionPrice = async (event: React.FormEvent) => {
    event.preventDefault();
    const price = parsePrice(sectionPrice);
    if (!activeSection || price == null) {
      setNotice({
        tone: "error",
        message: "1원 이상의 구역 가격을 입력해 주세요.",
      });
      return;
    }

    try {
      const result = await sectionMutation.mutateAsync({
        section: activeSection,
        price,
      });
      setNotice({
        tone: "success",
        message: `${result.section} 구역 ${result.updatedCount}석의 가격을 변경했습니다.${result.skippedCount > 0 ? ` 판매 중인 ${result.skippedCount}석은 제외했습니다.` : ""}`,
      });
      setSectionPrice("");
    } catch (error) {
      setNotice({ tone: "error", message: getMutationError(error) });
    }
  };

  const submitSeatPrice = async (event: React.FormEvent) => {
    event.preventDefault();
    const price = parsePrice(seatPrice);
    if (!selectedSeat || selectedSeat.status !== "AVAILABLE" || price == null) {
      setNotice({
        tone: "error",
        message: "판매 가능한 좌석과 1원 이상의 가격을 확인해 주세요.",
      });
      return;
    }

    try {
      await seatMutation.mutateAsync({ seatId: selectedSeat.id, price });
      setNotice({
        tone: "success",
        message: `${seatLabel(selectedSeat)} 가격을 변경했습니다.`,
      });
      setSeatPrice("");
    } catch (error) {
      setNotice({ tone: "error", message: getMutationError(error) });
    }
  };

  return (
    <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-zinc-200 px-4 py-3">
          <h2 className="text-sm font-bold text-zinc-900">좌석별 가격</h2>
          <p className="ml-auto text-xs text-zinc-500">
            판매 가능한 좌석만 선택할 수 있습니다.
          </p>
        </div>
        <div className="h-[500px] overflow-auto bg-zinc-50 p-4">
          <svg
            role="img"
            aria-label="관리자 좌석 가격 배치도"
            viewBox={`0 0 ${viewBox.width} ${viewBox.height}`}
            className="mx-auto h-auto min-w-[680px] max-w-[760px]"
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
              fill="#fff"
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
                    opacity={disabled ? 0.65 : 1}
                    className={
                      disabled ? "cursor-not-allowed" : "cursor-pointer"
                    }
                    onClick={() => {
                      if (disabled) return;
                      setSelectedSeatId(selected ? null : seat.id);
                      setSeatPrice(selected ? "" : String(seat.price));
                      setNotice(null);
                    }}
                  >
                    <title>
                      {seatLabel(seat)} · {formatPrice(seat.price)} ·{" "}
                      {getStatusLabel(seat.status)}
                    </title>
                  </rect>
                  <text
                    x={seat.x + SEAT_WIDTH / 2}
                    y={seat.y + 16}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="700"
                    fill={disabled ? "#71717a" : "#18181b"}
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

      <aside className="space-y-4">
        {notice ? (
          <div
            role="status"
            className={`rounded-lg border p-3 text-sm ${notice.tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"}`}
          >
            {notice.message}
          </div>
        ) : null}

        <form
          onSubmit={submitSectionPrice}
          className="rounded-xl border border-zinc-200 bg-white p-4"
        >
          <h2 className="text-sm font-bold text-zinc-900">구역 일괄 변경</h2>
          <label
            className="mt-4 block text-xs font-semibold text-zinc-600"
            htmlFor="section"
          >
            구역
          </label>
          <select
            id="section"
            value={activeSection}
            onChange={(event) => setSection(event.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
          >
            {sections.map((value) => (
              <option key={value} value={value}>
                {value} 구역
              </option>
            ))}
          </select>
          <PriceInput
            id="section-price"
            value={sectionPrice}
            onChange={setSectionPrice}
          />
          <button
            disabled={sectionMutation.isPending || !activeSection}
            className="mt-3 w-full rounded-lg bg-zinc-900 px-3 py-2 text-sm font-bold text-white disabled:bg-zinc-300"
          >
            {sectionMutation.isPending ? "변경 중..." : "구역 가격 변경"}
          </button>
        </form>

        <form
          onSubmit={submitSeatPrice}
          className="rounded-xl border border-zinc-200 bg-white p-4"
        >
          <h2 className="text-sm font-bold text-zinc-900">좌석 개별 변경</h2>
          {selectedSeat ? (
            <div className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-950">
              <p className="font-bold">{seatLabel(selectedSeat)}</p>
              <p className="mt-1">현재 {formatPrice(selectedSeat.price)}</p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">
              좌석맵에서 좌석을 선택하세요.
            </p>
          )}
          <PriceInput
            id="seat-price"
            value={seatPrice}
            onChange={setSeatPrice}
          />
          <button
            disabled={!selectedSeat || seatMutation.isPending}
            className="mt-3 w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white disabled:bg-zinc-300"
          >
            {seatMutation.isPending ? "변경 중..." : "좌석 가격 변경"}
          </button>
        </form>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 text-xs text-zinc-600">
          <p>
            <span className="font-bold text-emerald-700">초록</span> 판매 가능 ·
            편집 가능
          </p>
          <p className="mt-2">
            <span className="font-bold text-amber-700">주황</span> 선점 중 ·
            편집 제외
          </p>
          <p className="mt-2">
            <span className="font-bold text-zinc-500">회색</span> 예약 완료 ·
            편집 제외
          </p>
        </div>
      </aside>
    </section>
  );
}

function PriceInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="mt-3">
      <label htmlFor={id} className="block text-xs font-semibold text-zinc-600">
        새 가격
      </label>
      <div className="mt-1 flex items-center rounded-lg border border-zinc-200 bg-white px-3 focus-within:border-indigo-500">
        <input
          id={id}
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="가격 입력"
          className="min-w-0 flex-1 py-2 text-sm outline-none"
        />
        <span className="text-sm text-zinc-500">원</span>
      </div>
    </div>
  );
}

function parsePrice(value: string) {
  const price = Number(value);
  return Number.isSafeInteger(price) && price > 0 ? price : null;
}
function formatPrice(price: number) {
  return `${price.toLocaleString("ko-KR")}원`;
}
function seatLabel(seat: SeatResponse) {
  return `${seat.section} ${seat.rowName}열 ${seat.seatNumber}번`;
}
function getMutationError(error: unknown) {
  return getAdminErrorMessage(error, {
    byCode: {
      SCHEDULE_SEAT_PRICE_LOCKED:
        "좌석 상태가 변경되어 가격을 수정할 수 없습니다. 최신 상태를 확인해 주세요.",
    },
    fallback: "가격 변경에 실패했습니다. 잠시 후 다시 시도해 주세요.",
  });
}
function getViewBox(seats: SeatResponse[]) {
  if (seats.length === 0) return { width: 720, height: 420 };
  return {
    width: Math.max(...seats.map((seat) => seat.x)) + SEAT_WIDTH + MAP_PADDING,
    height:
      Math.max(...seats.map((seat) => seat.y)) + SEAT_HEIGHT + MAP_PADDING,
  };
}
function getSeatFill(status: SeatStatus, type: SeatType, selected: boolean) {
  if (selected) return "#c7d2fe";
  if (status === "HOLD") return "#f59e0b";
  if (status === "RESERVED") return "#d4d4d8";
  return type === "VIP" ? "#facc15" : "#22c55e";
}
function getSeatStroke(status: SeatStatus) {
  return status === "HOLD"
    ? "#b45309"
    : status === "RESERVED"
      ? "#a1a1aa"
      : "#15803d";
}
function getStatusLabel(status: SeatStatus) {
  return status === "AVAILABLE"
    ? "판매 가능"
    : status === "HOLD"
      ? "선점 중"
      : "예약 완료";
}
