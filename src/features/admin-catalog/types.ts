export type AdminVenue = {
  id: number;
  name: string;
  address: string | null;
  active: boolean;
};

export type VenueSeatType = "VIP" | "R" | "S" | "A" | "NORMAL";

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
