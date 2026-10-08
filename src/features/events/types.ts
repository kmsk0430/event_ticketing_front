// 백엔드 EventResponse(id, venueId, title, nextStartsAt) 기준. (REST Docs 계약)
export type EventResponse = {
  id: number;
  venueId: number;
  title: string;
  // 판매 중(시작 전)인 활성 회차 중 가장 이른 시작 시각. null이면 판매 중 회차가 없는 이벤트.
  nextStartsAt: string | null;
};

export type EventScheduleResponse = {
  id: number;
  eventId: number;
  startsAt: string;
  endsAt: string;
};
