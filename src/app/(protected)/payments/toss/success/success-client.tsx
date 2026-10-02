"use client";

import Link from "next/link";
import {
  formatInstallment,
  formatPaymentMethodLabel,
} from "@/features/payments/format";
import { useConfirmTossPayment, usePayment } from "@/features/payments/queries";
import type {
  PaymentConfirmOutcome,
  PaymentResponse,
} from "@/features/payments/types";
import { useReservation } from "@/features/reservations/queries";
import { getErrorMessage } from "@/shared/api/error-message";
import { PageContainer } from "@/shared/ui/page-container";

export function TossSuccessClient({
  paymentKey,
  orderId,
  amount,
}: {
  paymentKey: string;
  orderId: string;
  amount: number;
}) {
  const validParams =
    paymentKey.length > 0 && orderId.length > 0 && Number.isFinite(amount);
  // 승인 요청은 query 가 마운트 시 한 번만 보낸다. 중복 방지 가드를 따로 두지 않아도
  // 같은 콜백 파라미터면 캐시된 결과를 재사용한다.
  const confirmQuery = useConfirmTossPayment(
    { paymentKey, orderId, amount },
    validParams,
  );

  return (
    <PageContainer as="main" className="py-16">
      <div className="mx-auto w-full max-w-xl">
        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          <p className="text-sm font-semibold text-indigo-600">Toss Payments</p>
          <h1 className="mt-2 text-2xl font-bold text-zinc-900">결제 승인</h1>

          {!validParams ? (
            <Message tone="error" text="결제 승인에 필요한 값이 부족합니다." />
          ) : confirmQuery.isPending ? (
            <Message tone="info" text="결제 승인 결과를 확인하고 있습니다." />
          ) : confirmQuery.isError ? (
            <Message
              tone="error"
              text={getErrorMessage(confirmQuery.error, {
                fallback:
                  "결제 승인 결과를 확인하지 못했습니다. 다시 결제하지 말고 내 결제에서 상태를 확인해 주세요.",
              })}
            />
          ) : confirmQuery.data ? (
            <ConfirmOutcome outcome={confirmQuery.data} />
          ) : null}

          <div className="mt-5 flex gap-2">
            <Link
              href="/me/reservations"
              className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
            >
              내 예약 보기
            </Link>
            <Link
              href="/events"
              className="inline-flex rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-bold text-zinc-700 hover:bg-zinc-50"
            >
              이벤트로 돌아가기
            </Link>
          </div>
        </section>
      </div>
    </PageContainer>
  );
}

/** 202의 승인 여부는 결제 상태로, 예매 완료 여부는 예약 상태로 판단한다. */
function ConfirmOutcome({ outcome }: { outcome: PaymentConfirmOutcome }) {
  const { payment, reservationFinalized } = outcome;
  const reservationQuery = useReservation(payment.reservationId, {
    enabled: !reservationFinalized,
    pollUntilSettled: true,
  });
  const { data: reservation, pollingExpired } = reservationQuery;
  const settled = reservation && reservation.status !== "PAYMENT_PENDING";
  const paymentQuery = usePayment(
    payment.paymentId,
    !reservationFinalized && !pollingExpired && !settled,
  );
  const latestPayment = paymentQuery.data ?? payment;

  if (reservationFinalized || reservation?.status === "RESERVED") {
    return <PaymentResult payment={latestPayment} />;
  }

  if (
    reservation?.status === "CANCELED" ||
    reservation?.status === "REFUNDED"
  ) {
    return (
      <Message
        tone="error"
        text="예약이 취소되었습니다. 결제 내역에서 결제 취소·환불 상태를 확인해 주세요."
      />
    );
  }

  if (
    reservation?.status === "EXPIRED" ||
    reservation?.status === "HOLD" ||
    latestPayment.status === "CONFIRM_FAILED"
  ) {
    return (
      <Message
        tone="error"
        text="예매가 완료되지 않았습니다. 예약이 만료되었거나 결제 승인이 완료되지 않았습니다. 내 결제·예약 내역을 확인해 주세요."
      />
    );
  }

  if (pollingExpired || reservationQuery.isError || paymentQuery.isError) {
    return (
      <Message
        tone="info"
        text="결과 확인이 지연되고 있습니다. 내 결제·예약 내역에서 상태를 확인해 주세요. 결과 확인 전 다시 결제하지 마세요."
      />
    );
  }

  if (
    ["CANCELING", "CANCEL_FAILED", "CANCELED"].includes(latestPayment.status)
  ) {
    return (
      <Message
        tone="info"
        text="결제 취소 상태를 확인하고 있습니다. 내 결제 내역에서 처리 상태를 확인해 주세요."
      />
    );
  }

  return (
    <Message
      tone="info"
      text={
        latestPayment.status === "APPROVED"
          ? "결제가 승인되었습니다. 예약을 확정하는 중입니다. 잠시만 기다려 주세요."
          : "결제 결과를 확인하고 있습니다. 결과 확인 전 다시 결제하지 마세요."
      }
    />
  );
}

function PaymentResult({ payment }: { payment: PaymentResponse }) {
  const methodLabel = formatPaymentMethodLabel(payment);

  return (
    <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
      <p className="font-bold text-emerald-950">결제가 완료되었습니다.</p>
      <p className="mt-2">예약 #{payment.reservationId}</p>
      <p className="mt-1">{payment.amount.toLocaleString("ko-KR")}원</p>
      {methodLabel ? <p className="mt-1">{methodLabel}</p> : null}
      {payment.cardNumber ? (
        <p className="mt-1">카드번호 {payment.cardNumber}</p>
      ) : null}
      {payment.method === "카드" ? (
        <p className="mt-1">
          {formatInstallment(payment.installmentPlanMonths)}
        </p>
      ) : null}
      {payment.receiptUrl ? (
        <a
          href={payment.receiptUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block font-semibold text-emerald-900 underline"
        >
          영수증 보기
        </a>
      ) : null}
    </div>
  );
}

function Message({ tone, text }: { tone: "info" | "error"; text: string }) {
  const className =
    tone === "error"
      ? "border-rose-200 bg-rose-50 text-rose-700"
      : "border-indigo-200 bg-indigo-50 text-indigo-700";

  return (
    <div className={`mt-5 rounded-lg border p-4 text-sm ${className}`}>
      {text}
    </div>
  );
}
