export type ReservationStatus =
  | "HOLD"
  | "RESERVED"
  | "EXPIRED"
  | "CANCELED"
  | "REFUNDED";

export type HoldReservationRequest = {
  scheduleId: number;
  scheduleSeatId: number;
};

export type HoldReservationResponse = {
  id: number;
  memberId: number;
  scheduleId: number;
  scheduleSeatId: number;
  status: "HOLD";
  holdExpiredAt: string;
};
