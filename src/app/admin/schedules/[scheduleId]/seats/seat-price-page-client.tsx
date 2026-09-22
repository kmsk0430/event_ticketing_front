"use client";

import Link from "next/link";
import { AdminSeatPriceEditor } from "@/features/seats/components/admin-seat-price-editor";
import { useSeats } from "@/features/seats/queries";
import { getAdminErrorMessage } from "@/shared/api/error-message";

export function AdminSeatPricePageClient({
  scheduleId,
}: {
  scheduleId: number;
}) {
  const seatsQuery = useSeats(Number.isFinite(scheduleId) ? scheduleId : null);

  return (
    <main>
      <Link
        href="/admin/schedules"
        className="text-sm font-semibold text-indigo-600"
      >
        ← 회차 선택
      </Link>
      <h1 className="mt-4 text-xl font-semibold text-zinc-950">
        회차 #{scheduleId} 좌석 가격
      </h1>
      <p className="mt-2 text-sm text-zinc-500">
        구역 단위 또는 좌석 단위로 가격을 변경할 수 있습니다.
      </p>

      <div className="mt-6">
        {!Number.isFinite(scheduleId) ? (
          <StateMessage message="올바르지 않은 회차 번호입니다." error />
        ) : seatsQuery.isPending ? (
          <div className="h-[500px] animate-pulse rounded-xl bg-zinc-100" />
        ) : seatsQuery.isError ? (
          <StateMessage
            message={getAdminErrorMessage(seatsQuery.error, {
              fallback: "좌석을 불러오지 못했습니다.",
            })}
            error
          />
        ) : seatsQuery.data.length === 0 ? (
          <StateMessage message="등록된 좌석이 없습니다." />
        ) : (
          <AdminSeatPriceEditor
            scheduleId={scheduleId}
            seats={seatsQuery.data}
          />
        )}
      </div>
    </main>
  );
}

function StateMessage({
  message,
  error = false,
}: {
  message: string;
  error?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-8 text-center text-sm ${error ? "border-rose-200 bg-rose-50 text-rose-700" : "border-zinc-200 bg-white text-zinc-500"}`}
    >
      {message}
    </div>
  );
}
