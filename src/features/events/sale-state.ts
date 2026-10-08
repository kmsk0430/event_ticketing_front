import type { EventResponse, EventScheduleResponse } from "./types";

export type ScheduleSaleState = "upcoming" | "started" | "ended";

// 판매는 회차 시작 시각에 마감된다(백엔드 EVENT_SCHEDULE_CLOSED와 같은 기준). 끝난 회차는 "종료", 진행 중은 "공연 중".
export function getScheduleSaleState(
  schedule: Pick<EventScheduleResponse, "startsAt" | "endsAt">,
  now = Date.now(),
): ScheduleSaleState {
  if (new Date(schedule.endsAt).getTime() <= now) return "ended";
  if (new Date(schedule.startsAt).getTime() <= now) return "started";
  return "upcoming";
}

export function isOnSale(
  schedule: Pick<EventScheduleResponse, "startsAt" | "endsAt">,
  now = Date.now(),
) {
  return getScheduleSaleState(schedule, now) === "upcoming";
}

// 판매 중(시작 전) 회차가 하나도 없으면 판매가 마감된 이벤트다(끝났거나 진행 중만 남음).
export function isEventEnded(event: Pick<EventResponse, "nextStartsAt">) {
  return event.nextStartsAt == null;
}

export function saleStateLabel(state: ScheduleSaleState) {
  if (state === "ended") return "종료";
  if (state === "started") return "공연 중 · 판매 마감";
  return null;
}
