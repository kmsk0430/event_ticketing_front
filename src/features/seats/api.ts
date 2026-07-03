import { apiClient } from "@/shared/api/api-client";
import type { SeatResponse } from "./types";

export function getSeats(scheduleId: number): Promise<SeatResponse[]> {
  return apiClient<SeatResponse[]>(`/event-schedules/${scheduleId}/seats`);
}
