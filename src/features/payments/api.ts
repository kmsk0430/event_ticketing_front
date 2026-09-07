import { authedClient, authedRequest } from "@/shared/api/authed-client";
import type { PageResponse } from "@/shared/api/types";
import type {
  PaymentConfirmOutcome,
  PaymentConfirmRequest,
  PaymentReadyRequest,
  PaymentReadyResponse,
  PaymentRefundRequest,
  PaymentResponse,
  PaymentSummary,
} from "./types";

export function readyTossPayment(
  body: PaymentReadyRequest,
): Promise<PaymentReadyResponse> {
  return authedClient<PaymentReadyResponse>("/payments/toss/ready", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

// 200은 예약 확정 완료, 202는 승인 결과 확인 또는 예약 확정 대기다.
// 202도 성공 응답이므로 fetch가 예외를 던지지 않는다. 상태를 직접 봐야 구분된다.
export async function confirmTossPayment(
  body: PaymentConfirmRequest,
): Promise<PaymentConfirmOutcome> {
  const { data, httpStatus } = await authedRequest<PaymentResponse>(
    "/payments/toss/confirm",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );

  return { payment: data, reservationFinalized: httpStatus === 200 };
}

// RESERVED 예약과 연결된 APPROVED 결제 환불. 예약 기준으로 요청한다.
export function refundTossPayment(
  body: PaymentRefundRequest,
): Promise<PaymentResponse> {
  return authedClient<PaymentResponse>("/payments/toss/refund", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type MyPaymentsParams = {
  page?: number;
  size?: number;
};

export function getMyPayments({
  page = 0,
  size = 20,
}: MyPaymentsParams = {}): Promise<PageResponse<PaymentSummary>> {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(page));
  searchParams.set("size", String(size));

  return authedClient<PageResponse<PaymentSummary>>(
    `/payments/me?${searchParams.toString()}`,
  );
}

export function getPayment(paymentId: number): Promise<PaymentResponse> {
  return authedClient<PaymentResponse>(`/payments/${paymentId}`);
}
