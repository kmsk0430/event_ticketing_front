import { updateSelectedSeatPrices } from "./bulk-price";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { hasErrorCode } from "@/shared/api/error-message";
import { queryKeys } from "@/shared/api/query-keys";
import {
  getAdminSeats,
  getSeats,
  updateSeatPrice,
  updateSectionPrice,
} from "./api";

export function useSeats(scheduleId: number | null) {
  return useQuery({
    queryKey:
      scheduleId == null ? ["seats", "idle"] : queryKeys.seats(scheduleId),
    queryFn: () => getSeats(scheduleId as number),
    enabled: scheduleId != null,
    // 판매가 마감된 회차(공연 시작)는 더 바뀔 것이 없으므로 15초 폴링을 멈춘다.
    refetchInterval: (query) =>
      hasErrorCode(query.state.error, "EVENT_SCHEDULE_CLOSED") ? false : 15_000,
    refetchOnWindowFocus: true,
    retry: (failureCount, error) =>
      !hasErrorCode(error, "EVENT_SCHEDULE_CLOSED") && failureCount < 3,
  });
}

export function useAdminSeats(scheduleId: number | null) {
  return useQuery({
    queryKey: ["admin", "schedule-seats", scheduleId],
    queryFn: () => getAdminSeats(scheduleId as number),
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
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.seats(scheduleId),
        }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "schedule-seats", scheduleId],
        }),
      ]),
  });
}

export function useUpdateSeatPrice(scheduleId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ seatId, price }: { seatId: number; price: number }) =>
      updateSeatPrice(seatId, price),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.seats(scheduleId),
        }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "schedule-seats", scheduleId],
        }),
      ]),
  });
}

export function useUpdateSelectedSeatPrices(scheduleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ seatIds, price }: { seatIds: number[]; price: number }) =>
      updateSelectedSeatPrices(seatIds, price),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.seats(scheduleId),
        }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "schedule-seats", scheduleId],
        }),
      ]),
  });
}
