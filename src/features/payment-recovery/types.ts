// 관리자 결제 복구 조회 응답. 백엔드 PaymentRecoveryController의 조회 DTO를 따른다.
export type PaymentRecoveryTarget = {
  paymentId: number;
  memberId: number;
  reservationId: number;
  orderId: string;
  paymentKey: string | null;
  amount: number;
  status: string;
  provider: "TOSS";
};

export type PaymentFailureType = string;

export type PaymentFailure = {
  failureId: number;
  paymentId: number;
  type: PaymentFailureType;
  message: string | null;
  retryCount: number;
  resolved: boolean;
  createdAt: string;
};
