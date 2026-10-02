import { authedClient } from "@/shared/api/authed-client";
import type { PageResponse } from "@/shared/api/types";
import type { PaymentFailure, PaymentRecoveryTarget } from "./types";

// 사람이 봐야 하는 결제(CANCEL_FAILED 등 수동 검토 대상). 자동 복구가 손을 뗀 건이다.
export function getManualReviews({
  page = 0,
  size = 20,
}: { page?: number; size?: number } = {}): Promise<
  PageResponse<PaymentRecoveryTarget>
> {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  return authedClient<PageResponse<PaymentRecoveryTarget>>(
    `/admin/payments/recovery/manual-reviews?${params.toString()}`,
  );
}

export function getPaymentFailures({
  resolved,
  page = 0,
  size = 20,
}: { resolved?: boolean; page?: number; size?: number } = {}): Promise<
  PageResponse<PaymentFailure>
> {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (resolved !== undefined) params.set("resolved", String(resolved));
  return authedClient<PageResponse<PaymentFailure>>(
    `/admin/payments/recovery/failures?${params.toString()}`,
  );
}
