import { apiClient } from "@/shared/api/api-client";
import type { PageResponse } from "@/shared/api/types";
import type { EventResponse, EventScheduleResponse } from "./types";

export type GetEventsParams = {
  title?: string;
  page?: number;
  size?: number;
};

// 이벤트 목록 조회 (공개 API → 토큰 불필요한 저수준 client 사용)
export function getEvents({
  title,
  page = 0,
  size = 20,
}: GetEventsParams = {}): Promise<PageResponse<EventResponse>> {
  const searchParams = new URLSearchParams();
  if (title) searchParams.set("title", title);
  searchParams.set("page", String(page));
  searchParams.set("size", String(size));

  return apiClient<PageResponse<EventResponse>>(
    `/events?${searchParams.toString()}`,
  );
}

export function getEvent(eventId: number): Promise<EventResponse> {
  return apiClient<EventResponse>(`/events/${eventId}`);
}

export function getEventSchedules(
  eventId: number,
): Promise<EventScheduleResponse[]> {
  // 끝난 회차도 받아 "종료"로 보여 준다. 선택·판매 가능 여부는 화면이 시작·종료 시각으로 판단한다.
  return apiClient<EventScheduleResponse[]>(
    `/events/${eventId}/schedules?includeEnded=true`,
  );
}

export function getEventSchedule(
  scheduleId: number,
): Promise<EventScheduleResponse> {
  return apiClient<EventScheduleResponse>(`/event-schedules/${scheduleId}`);
}
