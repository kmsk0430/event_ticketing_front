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
  // 결제 수단 스냅샷. 카드 결제가 아니거나 백엔드가 값을 못 받으면 null로 온다.
  method: string | null;
  cardIssuerCode: string | null;
  cardIssuerName: string | null;
  cardAcquirerCode: string | null;
  cardAcquirerName: string | null;
  cardNumber: string | null;
  cardType: string | null;
  installmentPlanMonths: number | null;
  receiptUrl: string | null;
  approvedAt: string | null;
  easyPayProvider: string | null;
};

// 결제 승인 결과. PG 승인이 끝나도 예약 확정까지 끝났는지는 별개다.
//
// 예약 확정이 일시적 DB 오류(락 경합 등)로 미뤄지면 백엔드는 결제를 APPROVED,
// 예약을 PAYMENT_PENDING으로 남기고 복구 스케줄러에 넘긴다. 이때 응답은 202다.
// 결제 상태는 두 경우 모두 APPROVED라 payment 본문만으로는 구분되지 않으므로
// HTTP 상태로 판별한 결과를 함께 싣는다.
//
// 주의: reservationFinalized가 false여도 실패가 아니다. 결제는 이미 승인(과금)됐으므로
// 재결제를 유도하면 안 된다.
export type PaymentConfirmOutcome = {
  payment: PaymentResponse;
  reservationFinalized: boolean;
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
  // 목록에서 보여줄 결제 수단 요약. 상세(PaymentResponse)보다 축약된 부분집합이다.
  method: string | null;
  cardIssuerCode: string | null;
  cardIssuerName: string | null;
  cardType: string | null;
  easyPayProvider: string | null;
};
