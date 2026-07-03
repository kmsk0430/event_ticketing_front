// 백엔드 EventResponse(id, venueId, title) 기준. (REST Docs 계약)
export type EventResponse = {
  id: number;
  venueId: number;
  title: string;
};

export type EventScheduleResponse = {
  id: number;
  eventId: number;
  startsAt: string;
};
