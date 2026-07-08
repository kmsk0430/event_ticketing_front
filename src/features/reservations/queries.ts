import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/api-client";
import { queryKeys } from "@/shared/api/query-keys";
import { holdReservation } from "./api";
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
