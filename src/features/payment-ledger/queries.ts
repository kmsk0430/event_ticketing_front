import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getPaymentLedgerEntries } from "./api";
import type { PaymentLedgerEntryType } from "./types";

export function usePaymentLedgerEntries(
  entryType: PaymentLedgerEntryType | undefined,
  page: number,
) {
  return useQuery({
    queryKey: ["admin", "payment-ledger", { entryType, page }],
    queryFn: () => getPaymentLedgerEntries({ entryType, page }),
    placeholderData: keepPreviousData,
  });
}
