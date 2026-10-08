import { useEffect, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { hasErrorCode } from "@/shared/api/error-message";
import { queryKeys } from "@/shared/api/query-keys";
import {
  cancelReservation,
  getMyHolds,
  getMyReservations,
  getReservation,
  holdReservation,
} from "./api";
import type { HoldReservationRequest, ReservationStatus } from "./types";

export function useHoldReservation(scheduleId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: HoldReservationRequest) => holdReservation(request),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.seats(scheduleId),
      });
      // 선점으로 새 예약이 생겼으므로 목록 캐시도 오래된 것으로 표시한다.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.myReservations(),
      });
    },
    onError: (error) => {
      if (hasErrorCode(error, "SCHEDULE_SEAT_NOT_AVAILABLE")) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.seats(scheduleId),
        });
      }
    },
  });
}

// 결제 승인이 202로 돌아왔을 때 예약이 RESERVED로 확정되는지 지켜본다.
//
// 백엔드 복구 스케줄러는 최대 15분까지 백오프 재시도하고, 상한을 넘기면 사람 개입 대상이 된다.
// 화면에서 그만큼 기다릴 수 없으므로 제한 시간까지만 폴링하고 이후에는 안내로 넘긴다.
// 폴링 중단은 성공/실패 판정이 아니다. 승인 여부도 아직 불명확할 수 있다.
export const RESERVATION_POLL_INTERVAL_MS = 3_000;
export const RESERVATION_POLL_TIMEOUT_MS = 60_000;

/**
 * 다음 폴링까지의 간격. 멈춰야 하면 false.
 *
 * PAYMENT_PENDING 에 머무는 동안만 다시 묻는다. RESERVED(확정)나 CANCELED/REFUNDED(보상 취소)처럼
 * 더 변하지 않는 상태가 되면 멈춘다. 제한 시간을 넘겨도 멈추는데, 이는 실패 판정이 아니라
 * 화면에서 기다리기를 그만두는 것이다.
 */
export function nextReservationPollInterval({
  pollUntilSettled,
  pollingExpired,
  status,
}: {
  pollUntilSettled: boolean;
  pollingExpired: boolean;
  status?: ReservationStatus;
}): number | false {
  if (!pollUntilSettled || pollingExpired) return false;

  return status === "PAYMENT_PENDING" ? RESERVATION_POLL_INTERVAL_MS : false;
}

export function useReservation(
  reservationId: number | null,
  { enabled = true, pollUntilSettled = false } = {},
) {
  // 만료 플래그 대신 "어느 예약에서 만료됐는지"를 담는다.
  // 그래야 reservationId가 바뀔 때 effect 안에서 동기적으로 초기화하지 않아도 자연히 리셋된다.
  const [expiredReservationId, setExpiredReservationId] = useState<
    number | null
  >(null);

  useEffect(() => {
    if (!pollUntilSettled || !enabled || reservationId == null) return;

    const timer = setTimeout(
      () => setExpiredReservationId(reservationId),
      RESERVATION_POLL_TIMEOUT_MS,
    );

    return () => clearTimeout(timer);
  }, [enabled, pollUntilSettled, reservationId]);

  const pollingExpired =
    reservationId != null && expiredReservationId === reservationId;

  const query = useQuery({
    queryKey: queryKeys.reservation(reservationId ?? -1),
    queryFn: () => getReservation(reservationId as number),
    enabled: enabled && reservationId != null,
    refetchInterval: (query) =>
      nextReservationPollInterval({
        pollUntilSettled,
        pollingExpired,
        status: query.state.data?.status,
      }),
  });

  return { ...query, pollingExpired };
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
      // 결제 준비 화면이 staleTime 안에 캐시된 HOLD로 취소 버튼을 다시 보여 주지 않게 한다.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.reservation(reservation.id),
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

export function useMyHolds(scheduleId: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.myHolds(scheduleId),
    queryFn: () => getMyHolds(scheduleId),
    enabled,
  });
}
