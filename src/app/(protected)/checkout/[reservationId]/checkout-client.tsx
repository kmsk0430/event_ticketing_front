"use client";

import { ANONYMOUS, loadTossPayments } from "@tosspayments/tosspayments-sdk";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useReadyTossPayment } from "@/features/payments/queries";
import {
  formatRemainingTime,
  useHoldRemainingMs,
  useRecheckOnExpiry,
} from "@/features/reservations/hold-timer";
import {
  useCancelReservation,
  useReservation,
} from "@/features/reservations/queries";
import { queryKeys } from "@/shared/api/query-keys";
import type { PaymentReadyResponse } from "@/features/payments/types";
import { getErrorMessage, hasErrorCode } from "@/shared/api/error-message";
import { PageContainer } from "@/shared/ui/page-container";

export function CheckoutClient({ reservationId }: { reservationId: number }) {
  const readyMutation = useReadyTossPayment();
  // 선점 만료와 판매 마감(공연 시작)은 둘 다 "이 예약으로는 더 진행할 수 없다"라 같은 방식으로 재시도를 막고 재선택으로 보낸다.
  const holdExpired = hasErrorCode(
    readyMutation.error,
    "RESERVATION_HOLD_EXPIRED",
    "EVENT_SCHEDULE_CLOSED",
  );
  const [readyPayment, setReadyPayment] = useState<PaymentReadyResponse | null>(
    null,
  );
  // 결제 전이면 선점을 바로 풀 수 있게 한다. 만료를 기다리게 두면 그 좌석은 그동안 아무도 못 산다.
  const reservation = useReservation(reservationId);
  const cancelMutation = useCancelReservation();
  const queryClient = useQueryClient();
  // 선점 남은 시간. 결제 준비를 누르면 서버가 만료 시각을 다시 채워 주고(총 10분 상한) 응답 값으로 타이머를 갱신한다.
  const isHold = reservation.data?.status === "HOLD";
  const remainingMs = useHoldRemainingMs(
    isHold ? (reservation.data?.holdExpiredAt ?? null) : null,
  );
  const timerExpired = isHold && remainingMs <= 0;
  useRecheckOnExpiry(timerExpired, () => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.reservation(reservationId),
    });
  });
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const holdCanceled = cancelMutation.isSuccess;
  const canCancelHold =
    reservation.data?.status === "HOLD" && !holdExpired && !holdCanceled;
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
      // 연장된 만료 시각을 즉시 반영하고, 내 선점·내 예약 목록도 다시 받게 한다.
      queryClient.setQueryData(
        queryKeys.reservation(reservationId),
        (current: { holdExpiredAt: string } | undefined) =>
          current ? { ...current, holdExpiredAt: response.holdExpiredAt } : current,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.myReservations() });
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
        {isHold && !holdCanceled ? (
          <p
            className={`mt-2 text-sm font-semibold ${timerExpired ? "text-zinc-500" : "text-amber-700"}`}
          >
            {timerExpired
              ? "선점 시간이 지났습니다. 좌석을 다시 선택해 주세요."
              : `선점 남은 시간 ${formatRemainingTime(remainingMs)} · 첫 결제 준비에서 5분이 한 번 추가됩니다`}
          </p>
        ) : null}

        <button
          type="button"
          onClick={readyPaymentRequest}
          disabled={
            readyMutation.isPending ||
            holdExpired ||
            holdCanceled ||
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

        {holdCanceled ? (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            선점을 취소했습니다. 좌석은 다시 판매됩니다.{" "}
            <Link href="/events" className="font-semibold underline">
              이벤트 목록으로
            </Link>
          </div>
        ) : canCancelHold ? (
          confirmingCancel ? (
            <div
              role="group"
              aria-label="선점 취소 확인"
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm"
            >
              <p className="text-rose-800">
                선점을 취소하면 이 좌석은 바로 다른 사람에게 풀립니다. 취소할까요?
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => cancelMutation.mutate(reservationId)}
                  disabled={cancelMutation.isPending}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {cancelMutation.isPending ? "취소 중…" : "선점 취소 확정"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingCancel(false)}
                  disabled={cancelMutation.isPending}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700"
                >
                  돌아가기
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingCancel(true)}
              className="mt-4 ml-3 inline-block rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
            >
              선점 취소
            </button>
          )
        ) : null}
        {cancelMutation.isError ? (
          <ErrorBox
            message={getErrorMessage(cancelMutation.error, {
              fallback: "선점 취소에 실패했습니다. 잠시 후 다시 시도해 주세요.",
            })}
          />
        ) : null}
      </section>

      {readyPayment && !holdCanceled ? (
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
