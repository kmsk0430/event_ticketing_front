export type SeatType = "VIP" | "NORMAL";

export type SeatStatus = "AVAILABLE" | "HOLD" | "RESERVED";

export type SeatResponse = {
  id: number;
  scheduleId: number;
  x: number;
  y: number;
  section: string;
  rowName: string;
  seatNumber: number;
  seatType: SeatType;
  status: SeatStatus;
};
