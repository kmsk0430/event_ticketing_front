import { authedClient } from "@/shared/api/authed-client";
import type { PageResponse } from "@/shared/api/types";
import type {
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

export function confirmTossPayment(
  body: PaymentConfirmRequest,
): Promise<PaymentResponse> {
  return authedClient<PaymentResponse>("/payments/toss/confirm", {
    method: "POST",
    body: JSON.stringify(body),
  });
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
