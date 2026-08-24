import { authedClient } from "@/shared/api/authed-client";
import type {
  AdminEvent,
  AdminSchedule,
  AdminVenue,
  AdminVenueSeat,
  VenueSeatType,
} from "./types";

export const getAdminVenues = () => authedClient<AdminVenue[]>("/admin/venues");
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
export const deactivateVenueSeat = (venueId: number, seatId: number) =>
  authedClient<AdminVenueSeat>(
    `/admin/venues/${venueId}/seats/${seatId}/deactivate`,
    { method: "PATCH" },
  );

export const getAdminEvents = () => authedClient<AdminEvent[]>("/admin/events");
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
