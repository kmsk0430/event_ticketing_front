import { authedClient } from "@/shared/api/authed-client";
import type {
  AdminEvent,
  AdminSchedule,
  AdminVenue,
  AdminVenueSeat,
  VenueSeatBatchCreateItem,
  VenueSeatBatchUpdateItem,
  VenueSeatRowRequest,
  VenueSeatType,
} from "./types";

export const getAdminVenues = () => authedClient<AdminVenue[]>("/admin/venues");
export const createVenue = (body: { name: string; address: string }) =>
  authedClient<AdminVenue>("/admin/venues", {
    method: "POST",
    body: JSON.stringify(body),
  });
export const updateVenue = (
  id: number,
  body: { name: string; address: string },
) =>
  authedClient<AdminVenue>(`/admin/venues/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
export const deactivateVenue = (id: number) =>
  authedClient<AdminVenue>(`/admin/venues/${id}/deactivate`, {
    method: "PATCH",
  });

export const getAdminVenueSeats = (venueId: number) =>
  authedClient<AdminVenueSeat[]>(`/admin/venues/${venueId}/seats`);
export const updateVenueSeat = (
  venueId: number,
  seatId: number,
  body: {
    section: string;
    rowName: string;
    seatNumber: string;
    x: number;
    y: number;
    seatType: VenueSeatType;
  },
) =>
  authedClient<AdminVenueSeat>(`/admin/venues/${venueId}/seats/${seatId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
export const createVenueSeatRow = (
  venueId: number,
  body: VenueSeatRowRequest,
) =>
  authedClient<AdminVenueSeat[]>(`/admin/venues/${venueId}/seats/bulk`, {
    method: "POST",
    body: JSON.stringify(body),
  });
// 열 단위 API를 순서대로 호출한다. 한 열이 실패하면 앞 열은 이미 저장된 상태이므로
// 어디까지 만들어졌는지 메시지에 남겨 관리자가 이어서 처리할 수 있게 한다.
export async function createSeatGrid(
  venueId: number,
  rows: VenueSeatRowRequest[],
): Promise<AdminVenueSeat[]> {
  const created: AdminVenueSeat[] = [];
  for (const [index, row] of rows.entries()) {
    try {
      created.push(...(await createVenueSeatRow(venueId, row)));
    } catch (error) {
      const cause = error instanceof Error ? error.message : String(error);
      throw new Error(
        `${index}개 열까지 생성한 뒤 ${index + 1}번째 열(${row.rowName}열)에서 실패했습니다: ${cause}`,
      );
    }
  }
  return created;
}
// 배치 편집기 저장 경로. 한 트랜잭션으로 전부 저장되거나 전부 실패한다(백엔드 docs/admin-seat-layout-design.md 결정 2).
export const createVenueSeatsBatch = (
  venueId: number,
  seats: VenueSeatBatchCreateItem[],
) =>
  authedClient<AdminVenueSeat[]>(`/admin/venues/${venueId}/seats/batch`, {
    method: "POST",
    body: JSON.stringify({ seats }),
  });
export const updateVenueSeatsBatch = (
  venueId: number,
  seats: VenueSeatBatchUpdateItem[],
) =>
  authedClient<AdminVenueSeat[]>(`/admin/venues/${venueId}/seats/batch`, {
    method: "PATCH",
    body: JSON.stringify({ seats }),
  });
// 공연장 좌석 물리 삭제. 회차 좌석은 복사본이라 기존 회차·사용자 화면에 영향이 없고, 지운 이름은 다시 만들 수 있다.
export const deleteVenueSeatsBatch = (venueId: number, seatIds: number[]) =>
  authedClient<number>(`/admin/venues/${venueId}/seats/batch-delete`, {
    method: "POST",
    body: JSON.stringify({ seatIds }),
  });
export const deactivateVenueSeat = (venueId: number, seatId: number) =>
  authedClient<AdminVenueSeat>(
    `/admin/venues/${venueId}/seats/${seatId}/deactivate`,
    { method: "PATCH" },
  );

export const getAdminEvents = () => authedClient<AdminEvent[]>("/admin/events");
export const createEvent = (body: { venueId: number; title: string }) =>
  authedClient<AdminEvent>("/admin/events", {
    method: "POST",
    body: JSON.stringify(body),
  });
export const updateEvent = (
  id: number,
  body: { venueId: number; title: string },
) =>
  authedClient<AdminEvent>(`/admin/events/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
export const deactivateEvent = (id: number) =>
  authedClient<AdminEvent>(`/admin/events/${id}/deactivate`, {
    method: "PATCH",
  });

export const getAdminSchedules = (eventId: number) =>
  authedClient<AdminSchedule[]>(`/admin/events/${eventId}/schedules`);
export const createSchedule = (body: {
  eventId: number;
  startsAt: string;
  endsAt: string;
  defaultPrice: number;
}) =>
  authedClient<AdminSchedule>("/admin/event-schedules", {
    method: "POST",
    body: JSON.stringify(body),
  });
export const updateSchedule = (
  id: number,
  body: { startsAt: string; endsAt: string },
) =>
  authedClient<AdminSchedule>(`/admin/event-schedules/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
export const deactivateSchedule = (id: number) =>
  authedClient<AdminSchedule>(`/admin/event-schedules/${id}/deactivate`, {
    method: "PATCH",
  });
