"use client";

import { ANONYMOUS, loadTossPayments } from "@tosspayments/tosspayments-sdk";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useReadyTossPayment } from "@/features/payments/queries";
import type { PaymentReadyResponse } from "@/features/payments/types";
import { getErrorMessage, hasErrorCode } from "@/shared/api/error-message";
import { PageContainer } from "@/shared/ui/page-container";

export function CheckoutClient({ reservationId }: { reservationId: number }) {
  const readyMutation = useReadyTossPayment();
  const holdExpired = hasErrorCode(
    readyMutation.error,
    "RESERVATION_HOLD_EXPIRED",
  );
  const [readyPayment, setReadyPayment] = useState<PaymentReadyResponse | null>(
    null,
  );
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [widgetsReady, setWidgetsReady] = useState(false);
  const widgetsRef = useRef<Awaited<
    ReturnType<Awaited<ReturnType<typeof loadTossPayments>>["widgets"]>
  > | null>(null);

  const readyPaymentRequest = async () => {
    try {
      setPaymentError(null);
      setWidgetsReady(false);
      const response = await readyMutation.mutateAsync({ reservationId });
      setReadyPayment(response);
    } catch {
      // readyMutation.error가 화면 메시지로 노출된다.
    }
  };

  useEffect(() => {
    if (!readyPayment) return;

    let active = true;

    async function renderWidgets() {
      if (!readyPayment) return;

      try {
        setPaymentError(null);
        setWidgetsReady(false);

        if (!isWidgetClientKey(readyPayment.clientKey)) {
          setPaymentError(
            "Toss 결제위젯 클라이언트 키가 필요합니다. 백엔드 payment.toss.client-key를 test_gck_... 키로 설정해 주세요.",
          );
          return;
        }

        const tossPayments = await loadTossPayments(readyPayment.clientKey);
        const widgets = tossPayments.widgets({ customerKey: ANONYMOUS });
        widgetsRef.current = widgets;

        await widgets.setAmount({
          currency: "KRW",
          value: readyPayment.amount,
        });
        await widgets.renderPaymentMethods({ selector: "#payment-method" });
        await widgets.renderAgreement({ selector: "#agreement" });

        if (active) setWidgetsReady(true);
      } catch (error) {
        if (!active) return;
        setPaymentError(
          error instanceof Error
            ? error.message
            : "결제위젯을 렌더링하지 못했습니다. 잠시 후 다시 시도해 주세요.",
        );
      }
    }

    void renderWidgets();

    return () => {
      active = false;
      widgetsRef.current = null;
    };
  }, [readyPayment]);

  const requestPayment = async () => {
    if (!readyPayment || !widgetsRef.current) return;

    try {
      setPaymentError(null);
      const redirectUrls = getTossRedirectUrls(readyPayment);
      await widgetsRef.current.requestPayment({
        orderId: readyPayment.orderId,
        orderName: readyPayment.orderName,
        successUrl: redirectUrls.successUrl,
        failUrl: redirectUrls.failUrl,
        windowTarget: "self",
      });
    } catch (error) {
      setPaymentError(
        error instanceof Error
          ? error.message
          : "결제창을 열지 못했습니다. 잠시 후 다시 시도해 주세요.",
      );
    }
  };

  return (
    <PageContainer as="main" className="py-8">
      <div className="mx-auto w-full max-w-3xl">
      <Link href="/events" className="text-sm font-semibold text-indigo-600">
        ← 이벤트로 돌아가기
      </Link>

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-5">
        <p className="text-sm font-semibold text-indigo-600">Checkout</p>
        <h1 className="mt-1 text-2xl font-bold text-zinc-900">결제 준비</h1>
        <p className="mt-2 text-sm text-zinc-500">
          예약 #{reservationId}의 결제 정보를 생성한 뒤 Toss 결제창을 엽니다.
        </p>

        <button
          type="button"
          onClick={readyPaymentRequest}
          disabled={
            readyMutation.isPending ||
            holdExpired ||
            !Number.isFinite(reservationId)
          }
          className="mt-5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-zinc-300"
        >
          {readyMutation.isPending ? "준비 중..." : "결제 준비"}
        </button>

        {readyMutation.error ? (
          <ErrorBox
            message={getErrorMessage(readyMutation.error, {
              fallback: "결제 준비에 실패했습니다. 잠시 후 다시 시도해 주세요.",
            })}
          />
        ) : null}
        {holdExpired ? (
          <Link
            href="/events"
            className="mt-3 inline-block text-sm font-semibold text-indigo-600"
          >
            좌석 다시 선택하기
          </Link>
        ) : null}
      </section>

      {readyPayment ? (
        <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">결제 정보</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <SummaryRow label="주문번호" value={readyPayment.orderId} />
            <SummaryRow label="상품명" value={readyPayment.orderName} />
            <SummaryRow
              label="금액"
              value={`${readyPayment.amount.toLocaleString("ko-KR")}원`}
            />
            <SummaryRow label="상태" value={readyPayment.status} />
          </dl>

          <div id="payment-method" className="mt-5 min-h-36" />
          <div id="agreement" className="mt-3 min-h-16" />

          <button
            type="button"
            onClick={requestPayment}
            disabled={!widgetsReady}
            className="mt-5 w-full rounded-lg bg-zinc-900 px-4 py-3 text-sm font-bold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300"
          >
            {widgetsReady ? "Toss 결제하기" : "결제위젯 준비 중..."}
          </button>

          {paymentError ? <ErrorBox message={paymentError} /> : null}
        </section>
      ) : null}
    </div>
    </PageContainer>
  );
}

function isWidgetClientKey(clientKey: string) {
  return clientKey.startsWith("test_gck_") || clientKey.startsWith("live_gck_");
}

function getTossRedirectUrls(readyPayment: PaymentReadyResponse) {
  return {
    successUrl: withCurrentOrigin(readyPayment.successUrl),
    failUrl: withCurrentOrigin(readyPayment.failUrl),
  };
}

function withCurrentOrigin(url: string) {
  const parsed = new URL(url);
  return `${window.location.origin}${parsed.pathname}`;
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 border-b border-zinc-100 pb-3 last:border-b-0 last:pb-0">
      <dt className="w-24 shrink-0 text-zinc-500">{label}</dt>
      <dd className="min-w-0 flex-1 break-words font-semibold text-zinc-900">
        {value}
      </dd>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
      {message}
    </div>
  );
}
