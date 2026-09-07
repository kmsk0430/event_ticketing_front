export type AdminVenue = {
  id: number;
  name: string;
  address: string | null;
  active: boolean;
};

// 백엔드 VenueSeatType과 1:1이다.
export type VenueSeatType = "NORMAL" | "VIP" | "WHEELCHAIR";
export const VENUE_SEAT_TYPES: VenueSeatType[] = [
  "NORMAL",
  "VIP",
  "WHEELCHAIR",
];

// 한 열의 좌석을 번호 범위로 만드는 요청. 백엔드 VenueSeatBulkCreateRequest와 같다.
export type VenueSeatRowRequest = {
  section: string;
  rowName: string;
  startNumber: number;
  endNumber: number;
  startX: number;
  startY: number;
  gapX: number;
  seatType: VenueSeatType;
};

export type AdminVenueSeat = {
  id: number;
  venueId: number;
  section: string;
  rowName: string;
  seatNumber: string;
  x: number;
  y: number;
  seatType: VenueSeatType;
  active: boolean;
};

export type AdminEvent = {
  id: number;
  venueId: number;
  title: string;
  active: boolean;
};

export type AdminSchedule = {
  id: number;
  eventId: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
};
