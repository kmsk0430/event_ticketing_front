import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { ApiError } from "@/shared/api/api-client";
import { queryKeys } from "@/shared/api/query-keys";
import { cancelReservation, getMyReservations, holdReservation } from "./api";
import type { HoldReservationRequest } from "./types";

export function useHoldReservation(scheduleId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: HoldReservationRequest) => holdReservation(request),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.seats(scheduleId),
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.seats(scheduleId),
        });
      }
    },
  });
}

export function useMyReservations(size = 20) {
  return useInfiniteQuery({
    queryKey: queryKeys.myReservations(),
    queryFn: ({ pageParam }) => getMyReservations({ page: pageParam, size }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.hasNext ? lastPage.page + 1 : undefined,
  });
}

export function useCancelReservation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (reservationId: number) => cancelReservation(reservationId),
    onSuccess: (reservation) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.seats(reservation.scheduleId),
      });
    },
    // 성공(취소됨)이든 실패(이미 만료/취소 불가한 409)든 서버 상태로 다시 맞춘다.
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.myReservations(),
      });
    },
  });
}
