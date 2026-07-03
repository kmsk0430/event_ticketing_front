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
  return apiClient<EventScheduleResponse[]>(`/events/${eventId}/schedules`);
}

export function getEventSchedule(
  scheduleId: number,
): Promise<EventScheduleResponse> {
  return apiClient<EventScheduleResponse>(`/event-schedules/${scheduleId}`);
}
