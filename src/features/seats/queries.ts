import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import { getSeats, updateSeatPrice, updateSectionPrice } from "./api";

export function useSeats(scheduleId: number | null) {
  return useQuery({
    queryKey:
      scheduleId == null ? ["seats", "idle"] : queryKeys.seats(scheduleId),
    queryFn: () => getSeats(scheduleId as number),
    enabled: scheduleId != null,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });
}

export function useUpdateSectionPrice(scheduleId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ section, price }: { section: string; price: number }) =>
      updateSectionPrice(scheduleId, section, price),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.seats(scheduleId) }),
  });
}

export function useUpdateSeatPrice(scheduleId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ seatId, price }: { seatId: number; price: number }) =>
      updateSeatPrice(seatId, price),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.seats(scheduleId) }),
  });
}
