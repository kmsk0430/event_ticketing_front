import type { GetEventsParams } from "@/features/events/api";

export const queryKeys = {
  events: (params: GetEventsParams = {}) => ["events", params] as const,
  event: (eventId: number) => ["events", eventId] as const,
  schedules: (eventId: number) => ["events", eventId, "schedules"] as const,
  schedule: (scheduleId: number) => ["schedules", scheduleId] as const,
  seats: (scheduleId: number) => ["schedules", scheduleId, "seats"] as const,
};
