import type { GetEventsParams } from "@/features/events/api";

export const queryKeys = {
  events: (params: GetEventsParams = {}) => ["events", params] as const,
  event: (eventId: number) => ["events", eventId] as const,
  schedules: (eventId: number) => ["events", eventId, "schedules"] as const,
  schedule: (scheduleId: number) => ["schedules", scheduleId] as const,
  seats: (scheduleId: number) => ["schedules", scheduleId, "seats"] as const,
  // 무한 스크롤이므로 page는 pageParam으로 빠지고 base 키만 둔다.
  myReservations: () => ["reservations", "me"] as const,
  reservation: (reservationId: number) =>
    ["reservations", reservationId] as const,
  myPayments: () => ["payments", "me"] as const,
  payment: (paymentId: number) => ["payments", paymentId] as const,
};

export function isSeatsQuery(query: { queryKey: readonly unknown[] }) {
  return query.queryKey[0] === "schedules" && query.queryKey[2] === "seats";
}
