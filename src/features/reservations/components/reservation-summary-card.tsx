import Link from "next/link";
import type { ReservationStatus, ReservationSummary } from "../types";

const STATUS_LABEL: Record<ReservationStatus, { text: string; className: string }> =
  {
    HOLD: { text: "선점 중", className: "bg-amber-50 text-amber-700" },
    PAYMENT_PENDING: {
      text: "결제 처리 중",
      className: "bg-blue-50 text-blue-700",
    },
    RESERVED: { text: "예약 완료", className: "bg-emerald-50 text-emerald-700" },
    EXPIRED: { text: "만료됨", className: "bg-zinc-100 text-zinc-500" },
    CANCELED: { text: "취소됨", className: "bg-zinc-100 text-zinc-500" },
    REFUNDED: { text: "환불됨", className: "bg-zinc-100 text-zinc-500" },
  };

export function ReservationSummaryCard({
  reservation,
  onCancel,
  isCancelling,
}: {
  reservation: ReservationSummary;
  onCancel: (reservationId: number) => void;
  isCancelling: boolean;
}) {
  const badge = STATUS_LABEL[reservation.status];
  const seatLabel = reservation.seatLabels?.join(", ") || formatSeat(reservation);

  return (
    <li className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-zinc-900">
            {reservation.eventTitle ?? `예약 #${reservation.id}`}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            {formatDateTime(reservation.scheduleStartsAt)}
            {seatLabel ? ` · ${seatLabel}` : ""}
          </p>
        </div>
        <span
          className={`w-fit shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${badge.className}`}
        >
          {badge.text}
        </span>
      </div>

      {/* 종료 상태(만료·취소·환불)는 행동이 없으므로 빈 영역을 남기지 않는다. */}
      {["HOLD", "PAYMENT_PENDING", "RESERVED"].includes(reservation.status) ? (
      <div className="mt-3 flex items-center gap-2">
        {reservation.status === "HOLD" ? (
          <>
            <Link
              href={`/checkout/${reservation.id}`}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-bold text-white hover:bg-indigo-700"
            >
              결제 계속
            </Link>
            <button
              type="button"
              onClick={() => onCancel(reservation.id)}
              disabled={isCancelling}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
            >
              {isCancelling ? "취소 중…" : "취소"}
            </button>
          </>
        ) : reservation.status === "PAYMENT_PENDING" ? (
          <p className="text-xs text-zinc-500">결제 처리가 끝나면 확정됩니다.</p>
        ) : reservation.status === "RESERVED" ? (
          <p className="text-xs text-zinc-500">
            환불은 내 결제 화면에서 할 수 있습니다.
          </p>
        ) : null}
      </div>
      ) : null}
    </li>
  );
}

function formatSeat(reservation: ReservationSummary) {
  const { section, rowName, seatNumber } = reservation;
  if (!section && !rowName && !seatNumber) return "";
  return `${section ?? ""} ${rowName ?? ""}열 ${seatNumber ?? ""}번`.trim();
}

function formatDateTime(value: string | null) {
  if (!value) return "일시 미정";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "일시 미정";
  return date.toLocaleString("ko-KR", {
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
