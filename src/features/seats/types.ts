export type SeatType = "VIP" | "NORMAL";

export type SeatStatus = "AVAILABLE" | "HOLD" | "RESERVED";

export type SeatResponse = {
  id: number;
  scheduleId: number;
  x: number;
  y: number;
  section: string;
  rowName: string;
  seatNumber: string;
  seatType: SeatType;
  price: number;
  status: SeatStatus;
};

export type SeatPriceUpdateRequest = {
  price: number;
};

export type SectionPriceUpdateResponse = {
  scheduleId: number;
  section: string;
  price: number;
  updatedCount: number;
  skippedCount: number;
};
