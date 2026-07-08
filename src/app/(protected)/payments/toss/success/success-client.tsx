"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useConfirmTossPayment } from "@/features/payments/queries";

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
          <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <p className="font-bold text-emerald-950">결제가 완료되었습니다.</p>
            <p className="mt-2">예약 #{confirmMutation.data.reservationId}</p>
            <p className="mt-1">
              {confirmMutation.data.amount.toLocaleString("ko-KR")}원 ·{" "}
              {confirmMutation.data.status}
            </p>
          </div>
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
