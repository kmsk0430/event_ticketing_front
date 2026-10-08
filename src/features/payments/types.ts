export type PaymentStatus =
  | "READY"
  | "CONFIRMING"
  | "APPROVED"
  | "CONFIRM_FAILED"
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
  // 결제 준비로 다시 채워진 선점 만료 시각. 화면 타이머가 이 값으로 갱신된다.
  holdExpiredAt: string;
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

// 202는 CONFIRMING(승인 불명확) 또는 APPROVED(예약 확정 대기)일 수 있다.
// reservationFinalized=false만으로 승인 성공이나 실패를 판단하지 않는다.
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
  seatLabels?: string[];
  // 목록에서 보여줄 결제 수단 요약. 상세(PaymentResponse)보다 축약된 부분집합이다.
  method: string | null;
  cardIssuerCode: string | null;
  cardIssuerName: string | null;
  cardType: string | null;
  easyPayProvider: string | null;
};
