"use client";

import { useMemo, useState } from "react";
import { useUpdateSelectedSeatPrices, useUpdateSectionPrice } from "../queries";
import { AdminPriceSeatMap } from "./admin-price-seat-map";
import type { SeatResponse } from "../types";
import { getAdminErrorMessage } from "@/shared/api/error-message";

type Notice = { tone: "success" | "error"; message: string } | null;

export function AdminSeatPriceEditor({
  scheduleId,
  seats,
}: {
  scheduleId: number;
  seats: SeatResponse[];
}) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [section, setSection] = useState("");
  const [sectionPrice, setSectionPrice] = useState("");
  const [seatPrice, setSeatPrice] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const sectionMutation = useUpdateSectionPrice(scheduleId);
  const seatMutation = useUpdateSelectedSeatPrices(scheduleId);
  const sections = useMemo(
    () => [...new Set(seats.map((seat) => seat.section))].sort(),
    [seats],
  );
  const activeSection = sections.includes(section)
    ? section
    : (sections[0] ?? "");
  const selectedSeats = seats.filter(
    (seat) => selectedIds.includes(seat.id) && seat.status === "AVAILABLE",
  );
  const selectedSeatIds = selectedSeats.map((seat) => seat.id);
  const busy = seatMutation.isPending || sectionMutation.isPending;
  const selectRange = (ids: number[], additive: boolean) => {
    setSelectedIds((current) =>
      additive ? [...new Set([...current, ...ids])] : ids,
    );
    setSeatPrice("");
    setNotice(null);
  };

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
    if (selectedSeats.length === 0 || price == null) {
      setNotice({
        tone: "error",
        message: "판매 가능한 좌석과 1원 이상의 가격을 확인해 주세요.",
      });
      return;
    }

    try {
      const result = await seatMutation.mutateAsync({
        seatIds: selectedSeatIds,
        price,
      });
      setSelectedIds((current) =>
        current.filter((id) => !result.updatedIds.includes(id)),
      );
      setNotice({
        tone: result.failures.length > 0 ? "error" : "success",
        message: `${result.updatedIds.length}석의 가격을 변경했습니다.${result.failures.length > 0 ? ` ${result.failures.length}석은 변경하지 못했습니다. ${getMutationError(result.failures[0].error)} 실패한 좌석을 확인한 뒤 다시 시도해 주세요.` : ""}`,
      });
      if (result.failures.length === 0) setSeatPrice("");
    } catch (error) {
      setNotice({ tone: "error", message: getMutationError(error) });
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap gap-2" aria-label="구역 선택">
        {sections.map((value) => (
          <button
            type="button"
            key={value}
            disabled={busy}
            onClick={() => {
              setSection(value);
              selectRange(
                seats
                  .filter(
                    (seat) =>
                      seat.section === value && seat.status === "AVAILABLE",
                  )
                  .map((seat) => seat.id),
                false,
              );
            }}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 disabled:opacity-40"
          >
            {value} 구역 선택
          </button>
        ))}
      </div>
      <AdminPriceSeatMap
        seats={seats}
        selectedSeatIds={selectedSeatIds}
        section={activeSection}
        disabled={busy}
        onClear={() => {
          setSelectedIds([]);
          setSeatPrice("");
        }}
        onRangeSelect={selectRange}
        onSelect={(seat, additive) => {
          setSelectedIds((current) =>
            additive
              ? current.includes(seat.id)
                ? current.filter((id) => id !== seat.id)
                : [...current, seat.id]
              : [seat.id],
          );
          setSeatPrice(additive ? "" : String(seat.price));
          setSection(seat.section);
          setNotice(null);
        }}
      />
      {notice ? (
        <div
          role="status"
          className={`rounded-lg border p-3 text-sm ${notice.tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"}`}
        >
          {notice.message}
        </div>
      ) : null}
      <div className="grid min-w-0 gap-4 md:grid-cols-2 [&>form]:min-w-0">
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
            disabled={busy || !activeSection}
            className="mt-3 w-full rounded-lg bg-zinc-900 px-3 py-2 text-sm font-bold text-white disabled:bg-zinc-300"
          >
            {sectionMutation.isPending ? "변경 중..." : "구역 가격 변경"}
          </button>
        </form>

        <form
          onSubmit={submitSeatPrice}
          className="rounded-xl border border-zinc-200 bg-white p-4"
        >
          <h2 className="text-sm font-bold text-zinc-900">
            선택 좌석 가격 변경
          </h2>
          {selectedSeats.length > 0 ? (
            <div className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-950">
              <p className="font-bold">선택 {selectedSeats.length}석</p>
              <p className="mt-1">
                {selectedSeats.length === 1
                  ? `${seatLabel(selectedSeats[0])} · 현재 ${formatPrice(selectedSeats[0].price)}`
                  : "선택한 모든 좌석에 같은 가격을 적용합니다."}
              </p>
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
            disabled={selectedSeats.length === 0 || busy}
            className="mt-3 w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white disabled:bg-zinc-300"
          >
            {seatMutation.isPending
              ? "변경 중..."
              : `선택 ${selectedSeats.length}석 가격 변경`}
          </button>
        </form>
      </div>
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
