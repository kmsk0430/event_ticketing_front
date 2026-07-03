import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import {
  getEvent,
  getEvents,
  getEventSchedule,
  getEventSchedules,
  type GetEventsParams,
} from "./api";

export function useEvents(params: GetEventsParams = {}) {
  return useQuery({
    queryKey: queryKeys.events(params),
    queryFn: () => getEvents(params),
    placeholderData: keepPreviousData, // 페이지/검색 전환 시 이전 결과 유지(깜빡임 방지)
  });
}

export function useEvent(eventId: number) {
  return useQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Number.isFinite(eventId),
  });
}

export function useEventSchedules(eventId: number) {
  return useQuery({
    queryKey: queryKeys.schedules(eventId),
    queryFn: () => getEventSchedules(eventId),
    enabled: Number.isFinite(eventId),
  });
}

export function useEventSchedule(scheduleId: number) {
  return useQuery({
    queryKey: queryKeys.schedule(scheduleId),
    queryFn: () => getEventSchedule(scheduleId),
    enabled: Number.isFinite(scheduleId),
  });
}
