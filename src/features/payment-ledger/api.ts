import { authedClient } from "@/shared/api/authed-client";
import type { PageResponse } from "@/shared/api/types";
import type {
  PaymentLedgerEntry,
  PaymentLedgerEntryType,
  PaymentReconciliation,
} from "./types";

export function getPaymentLedgerEntries({
  entryType,
  page = 0,
  size = 20,
}: {
  entryType?: PaymentLedgerEntryType;
  page?: number;
  size?: number;
} = {}): Promise<PageResponse<PaymentLedgerEntry>> {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (entryType) params.set("entryType", entryType);
  return authedClient<PageResponse<PaymentLedgerEntry>>(
    `/admin/payment-ledger-entries?${params.toString()}`,
  );
}

export function reconcilePayment(
  paymentId: number,
): Promise<PaymentReconciliation> {
  return authedClient<PaymentReconciliation>(
    `/admin/payments/${paymentId}/reconciliation`,
  );
}
