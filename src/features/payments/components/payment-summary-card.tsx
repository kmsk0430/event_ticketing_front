import { formatPaymentMethodLabel } from "../format";
import type { PaymentStatus, PaymentSummary } from "../types";

const STATUS_LABEL: Record<PaymentStatus, { text: string; className: string }> = {
  READY: { text: "결제 대기", className: "bg-blue-50 text-blue-700" },
  CONFIRMING: { text: "승인 처리 중", className: "bg-blue-50 text-blue-700" },
  APPROVED: { text: "결제 완료", className: "bg-emerald-50 text-emerald-700" },
  CONFIRM_FAILED: { text: "승인 실패", className: "bg-rose-50 text-rose-700" },
  CANCELING: { text: "취소 처리 중", className: "bg-blue-50 text-blue-700" },
  CANCELED: { text: "환불됨", className: "bg-zinc-100 text-zinc-500" },
  CANCEL_FAILED: { text: "취소 실패", className: "bg-rose-50 text-rose-700" },
};

export function PaymentSummaryCard({
  payment,
  onRefund,
  isRefunding,
}: {
  payment: PaymentSummary;
  onRefund: (reservationId: number) => void;
  isRefunding: boolean;
}) {
  const badge = STATUS_LABEL[payment.status];
  const seatLabel = payment.seatLabels?.join(", ") || formatSeat(payment);
  const methodLabel = formatPaymentMethodLabel(payment);
  const showtimePassed = hasShowtimePassed(payment.scheduleStartsAt);
  const refundable = payment.status === "APPROVED" && !showtimePassed;

  return (
    <li className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-zinc-900">
            {payment.eventTitle ?? payment.orderId}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            {formatDateTime(payment.scheduleStartsAt)}
            {seatLabel ? ` · ${seatLabel}` : ""}
          </p>
          <p className="mt-1 text-sm font-semibold text-zinc-900">
            {payment.amount.toLocaleString("ko-KR")}원
          </p>
          {methodLabel ? (
            <p className="mt-0.5 text-xs text-zinc-500">{methodLabel}</p>
          ) : null}
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${badge.className}`}
        >
          {badge.text}
        </span>
      </div>

      {refundable ? (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => onRefund(payment.reservationId)}
            disabled={isRefunding}
            className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
          >
            {isRefunding ? "환불 처리 중…" : "환불"}
          </button>
        </div>
      ) : payment.status === "APPROVED" && showtimePassed ? (
        <p className="mt-3 text-xs text-zinc-500">공연 시작 후에는 환불할 수 없습니다.</p>
      ) : null}
    </li>
  );
}

// 서버가 회차 시작 시각 이후 환불을 409로 거절하므로, 화면에서도 같은 기준으로 버튼을 감춘다.
// 시작 시각을 모르면(null) 서버 판정에 맡기고 버튼은 보여 준다.
export function hasShowtimePassed(scheduleStartsAt: string | null, now = new Date()) {
  if (!scheduleStartsAt) return false;
  const startsAt = new Date(scheduleStartsAt);
  if (Number.isNaN(startsAt.getTime())) return false;
  return now.getTime() >= startsAt.getTime();
}

function formatSeat(payment: PaymentSummary) {
  const { section, rowName, seatNumber } = payment;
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
