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

export type PaymentGatewayStatus =
  | "READY"
  | "IN_PROGRESS"
  | "WAITING_FOR_DEPOSIT"
  | "DONE"
  | "CANCELED"
  | "PARTIAL_CANCELED"
  | "ABORTED"
  | "EXPIRED"
  | "NOT_FOUND"
  | "UNKNOWN";

export type PaymentReconciliation = {
  payment: {
    paymentId: number;
    reservationId: number;
    orderId: string;
    amount: number;
    status: string;
    provider: "TOSS";
    method: string | null;
  };
  reservationStatus: string | null;
  lookupOutcome:
    | "FOUND"
    | "NOT_FOUND"
    | "LOOKUP_UNCERTAIN"
    | "PAYMENT_KEY_MISSING";
  gateway: {
    status: PaymentGatewayStatus;
    orderId: string | null;
    amount: number | null;
    method: string | null;
  } | null;
  comparison: {
    paymentKeyMatches: boolean;
    orderIdMatches: boolean;
    amountMatches: boolean;
    methodMatches: boolean;
    statusMatches: boolean;
    matched: boolean;
  } | null;
};
