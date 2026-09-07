import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "./api";

export const adminCatalogKeys = {
  venues: ["admin", "venues"] as const,
  seats: (venueId: number) => ["admin", "venues", venueId, "seats"] as const,
  events: ["admin", "events"] as const,
  schedules: (eventId: number) =>
    ["admin", "events", eventId, "schedules"] as const,
};

export function useAdminVenues() {
  return useQuery({
    queryKey: adminCatalogKeys.venues,
    queryFn: api.getAdminVenues,
  });
}
export function useAdminVenueSeats(venueId: number | null) {
  return useQuery({
    queryKey:
      venueId == null
        ? ["admin", "venues", "idle"]
        : adminCatalogKeys.seats(venueId),
    queryFn: () => api.getAdminVenueSeats(venueId as number),
    enabled: venueId != null,
  });
}
export function useAdminEvents() {
  return useQuery({
    queryKey: adminCatalogKeys.events,
    queryFn: api.getAdminEvents,
  });
}
export function useAdminSchedules(eventId: number | null) {
  return useQuery({
    queryKey:
      eventId == null
        ? ["admin", "events", "idle"]
        : adminCatalogKeys.schedules(eventId),
    queryFn: () => api.getAdminSchedules(eventId as number),
    enabled: eventId != null,
  });
}

export function useCatalogMutation<T, R = unknown>(
  mutationFn: (value: T) => Promise<R>,
) {
  const client = useQueryClient();
  return useMutation<R, Error, T>({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin"] }),
  });
}
