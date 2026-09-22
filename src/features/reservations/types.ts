export type ReservationStatus =
  | "HOLD"
  | "PAYMENT_PENDING"
  | "RESERVED"
  | "EXPIRED"
  | "CANCELED"
  | "REFUNDED";

export type SeatType = "VIP" | "NORMAL";

export type HoldReservationRequest = { scheduleId: number } & (
  | { scheduleSeatIds: number[]; scheduleSeatId?: never }
  | { scheduleSeatId: number; scheduleSeatIds?: never }
);

export type HoldReservationResponse = {
  id: number;
  memberId: number;
  scheduleId: number;
  scheduleSeatId: number;
  scheduleSeatIds?: number[];
  status: "HOLD";
  holdExpiredAt: string;
};

// 예약 상세/취소 응답. 상태가 HOLD로 한정되지 않아 HoldReservationResponse와 분리한다.
export type ReservationResponse = {
  id: number;
  memberId: number;
  scheduleId: number;
  scheduleSeatId: number;
  scheduleSeatIds?: number[];
  status: ReservationStatus;
  holdExpiredAt: string;
};

// 내 예약 목록 항목. 백엔드가 이벤트/좌석 표시 정보를 함께 내려준다.
// 참조 데이터가 없으면 표시 필드는 null로 온다.
export type ReservationSummary = {
  id: number;
  status: ReservationStatus;
  holdExpiredAt: string;
  scheduleId: number;
  scheduleStartsAt: string | null;
  eventTitle: string | null;
  scheduleSeatId: number;
  scheduleSeatIds?: number[];
  section: string | null;
  rowName: string | null;
  seatNumber: string | null;
  seatType: SeatType | null;
  seatLabels?: string[];
};
