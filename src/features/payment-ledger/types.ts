export type PaymentLedgerEntryType = "APPROVAL" | "REFUND";

export type PaymentLedgerEntry = {
  id: number;
  paymentId: number;
  reservationId: number;
  memberId: number;
  entryType: PaymentLedgerEntryType;
  amount: number;
  provider: "TOSS";
  orderId: string;
  paymentKey: string | null;
  method: string | null;
  cancellationType: "USER_REFUND" | "FULFILLMENT_COMPENSATION" | null;
  operationKey: string;
  createdAt: string;
};
