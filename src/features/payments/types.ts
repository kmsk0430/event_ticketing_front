export type PaymentStatus =
  | "READY"
  | "CONFIRMING"
  | "APPROVED"
  | "CONFIRM_FAILED"
  | "FULFILLMENT_FAILED"
  | "CANCELING"
  | "CANCELED"
  | "CANCEL_FAILED";

export type PaymentProvider = "TOSS";

export type SeatType = "VIP" | "NORMAL";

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

// 환불은 결제가 아니라 예약 기준으로 건다.
export type PaymentRefundRequest = {
  reservationId: number;
};

// 내 결제 목록 항목. 목록에는 내부 식별자 paymentKey를 노출하지 않는다.
// 백엔드가 이벤트/좌석 표시 정보를 함께 내려주며, 참조 데이터가 없으면 null로 온다.
export type PaymentSummary = {
  paymentId: number;
  reservationId: number;
  orderId: string;
  amount: number;
  status: PaymentStatus;
  provider: PaymentProvider;
  scheduleStartsAt: string | null;
  eventTitle: string | null;
  section: string | null;
  rowName: string | null;
  seatNumber: string | null;
  seatType: SeatType | null;
};
