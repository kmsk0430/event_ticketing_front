"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import {
  formatInstallment,
  formatPaymentMethodLabel,
} from "@/features/payments/format";
import { useConfirmTossPayment } from "@/features/payments/queries";
import type {
  PaymentConfirmOutcome,
  PaymentResponse,
} from "@/features/payments/types";
import { useReservation } from "@/features/reservations/queries";

export function TossSuccessClient({
  paymentKey,
  orderId,
  amount,
}: {
  paymentKey: string;
  orderId: string;
  amount: number;
}) {
  const confirmMutation = useConfirmTossPayment();
  const requestedRef = useRef(false);
  const validParams =
    paymentKey.length > 0 && orderId.length > 0 && Number.isFinite(amount);

  useEffect(() => {
    if (!validParams || requestedRef.current) return;

    requestedRef.current = true;
    void confirmMutation.mutateAsync({ paymentKey, orderId, amount });
  }, [amount, confirmMutation, orderId, paymentKey, validParams]);

  return (
    <main className="mx-auto w-full max-w-xl px-5 py-16">
      <section className="rounded-xl border border-zinc-200 bg-white p-6">
        <p className="text-sm font-semibold text-indigo-600">Toss Payments</p>
        <h1 className="mt-2 text-2xl font-bold text-zinc-900">결제 승인</h1>

        {!validParams ? (
          <Message tone="error" text="결제 승인에 필요한 값이 부족합니다." />
        ) : confirmMutation.isPending ? (
          <Message tone="info" text="결제 승인 결과를 확인하고 있습니다." />
        ) : confirmMutation.isError ? (
          <Message
            tone="error"
            text={
              confirmMutation.error instanceof Error
                ? confirmMutation.error.message
                : "결제 승인에 실패했습니다."
            }
          />
        ) : confirmMutation.data ? (
          <ConfirmOutcome outcome={confirmMutation.data} />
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
    </main>
  );
}

/**
 * 결제 승인 결과를 화면 상태로 옮긴다.
 *
 * 확정까지 끝났으면(200) 바로 완료를 보여주고, 확정이 자동 복구로 넘어갔으면(202)
 * 예약이 RESERVED가 될 때까지 폴링한다. 202는 실패가 아니므로 재결제를 유도하지 않는다.
 */
function ConfirmOutcome({ outcome }: { outcome: PaymentConfirmOutcome }) {
  const { payment, reservationFinalized } = outcome;
  const { data: reservation, pollingExpired } = useReservation(
    payment.reservationId,
    { enabled: !reservationFinalized, pollUntilSettled: true },
  );

  if (reservationFinalized || reservation?.status === "RESERVED") {
    return <PaymentResult payment={payment} />;
  }

  // 영구 오류로 보상 취소된 경우. 결제도 함께 취소되므로 환불 안내로 넘긴다.
  if (reservation?.status === "CANCELED" || reservation?.status === "REFUNDED") {
    return (
      <Message
        tone="error"
        text="예약 확정에 실패해 결제가 자동으로 취소되었습니다. 결제 내역에서 환불 상태를 확인해 주세요."
      />
    );
  }

  if (pollingExpired) {
    return (
      <Message
        tone="info"
        text={
          "결제는 정상 처리되었습니다. 예약 확정 처리가 지연되고 있어 잠시 뒤 " +
          "내 예약에 반영됩니다. 다시 결제하지 마세요."
        }
      />
    );
  }

  return (
    <Message
      tone="info"
      text="결제가 완료되었습니다. 예약을 확정하는 중입니다. 잠시만 기다려 주세요."
    />
  );
}

function PaymentResult({ payment }: { payment: PaymentResponse }) {
  const methodLabel = formatPaymentMethodLabel(payment);

  return (
    <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
      <p className="font-bold text-emerald-950">결제가 완료되었습니다.</p>
      <p className="mt-2">예약 #{payment.reservationId}</p>
      <p className="mt-1">
        {payment.amount.toLocaleString("ko-KR")}원 · {payment.status}
      </p>
      {methodLabel ? <p className="mt-1">{methodLabel}</p> : null}
      {payment.cardNumber ? (
        <p className="mt-1">카드번호 {payment.cardNumber}</p>
      ) : null}
      {payment.method === "카드" ? (
        <p className="mt-1">{formatInstallment(payment.installmentPlanMonths)}</p>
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
