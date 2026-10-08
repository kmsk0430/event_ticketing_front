import type { GetEventsParams } from "@/features/events/api";

export const queryKeys = {
  events: (params: GetEventsParams = {}) => ["events", params] as const,
  event: (eventId: number) => ["events", eventId] as const,
  schedules: (eventId: number) => ["events", eventId, "schedules"] as const,
  schedule: (scheduleId: number) => ["schedules", scheduleId] as const,
  seats: (scheduleId: number) => ["schedules", scheduleId, "seats"] as const,
  // 무한 스크롤이므로 page는 pageParam으로 빠지고 base 키만 둔다.
  myReservations: () => ["reservations", "me"] as const,
  // myReservations 키의 접두어를 공유하므로 선점·취소 뒤 목록 무효화에 함께 갱신된다.
  myHolds: (scheduleId: number) =>
    ["reservations", "me", "holds", scheduleId] as const,
  reservation: (reservationId: number) =>
    ["reservations", reservationId] as const,
  myPayments: () => ["payments", "me"] as const,
  payment: (paymentId: number) => ["payments", paymentId] as const,
  // Toss 콜백 파라미터 한 벌당 confirm 결과 하나. 같은 콜백으로 다시 마운트되면
  // 재요청하지 않고 캐시된 결과를 쓴다.
  tossConfirm: (paymentKey: string, orderId: string, amount: number) =>
    ["payments", "toss-confirm", paymentKey, orderId, amount] as const,
};

export function isSeatsQuery(query: { queryKey: readonly unknown[] }) {
  return query.queryKey[0] === "schedules" && query.queryKey[2] === "seats";
}
