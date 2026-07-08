export type PaymentStatus =
  | "READY"
  | "CONFIRMING"
  | "APPROVED"
  | "CONFIRM_FAILED"
  | "CANCELING"
  | "CANCELED"
  | "CANCEL_FAILED";

export type PaymentProvider = "TOSS";

export type PaymentReadyRequest = {
  reservationId: number;
};

export type PaymentReadyResponse = {
  paymentId: number;
  reservationId: number;
  orderId: string;
  amount: number;
  status: "READY";
  clientKey: string;
  orderName: string;
  successUrl: string;
  failUrl: string;
};

export type PaymentConfirmRequest = {
  paymentKey: string;
  orderId: string;
  amount: number;
};

export type PaymentResponse = {
  paymentId: number;
  reservationId: number;
  orderId: string;
  paymentKey: string;
  amount: number;
  status: PaymentStatus;
  provider: PaymentProvider;
};
