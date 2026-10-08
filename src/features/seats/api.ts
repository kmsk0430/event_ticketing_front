import { apiClient } from "@/shared/api/api-client";
import { authedClient } from "@/shared/api/authed-client";
import type { SeatResponse, SectionPriceUpdateResponse } from "./types";

export function getSeats(scheduleId: number): Promise<SeatResponse[]> {
  return apiClient<SeatResponse[]>(`/event-schedules/${scheduleId}/seats`);
}

export function getAdminSeats(scheduleId: number): Promise<SeatResponse[]> {
  return authedClient<SeatResponse[]>(
    `/admin/event-schedules/${scheduleId}/seats`,
  );
}

export function updateSectionPrice(
  scheduleId: number,
  section: string,
  price: number,
): Promise<SectionPriceUpdateResponse> {
  return authedClient<SectionPriceUpdateResponse>(
    `/admin/event-schedules/${scheduleId}/sections/${encodeURIComponent(section)}/price`,
    { method: "PATCH", body: JSON.stringify({ price }) },
  );
}

export function updateSeatPrice(
  scheduleSeatId: number,
  price: number,
): Promise<SeatResponse> {
  return authedClient<SeatResponse>(
    `/admin/schedule-seats/${scheduleSeatId}/price`,
    { method: "PATCH", body: JSON.stringify({ price }) },
  );
}
