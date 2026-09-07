import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isSeatsQuery, queryKeys } from "@/shared/api/query-keys";
import {
  confirmTossPayment,
  getMyPayments,
  getPayment,
  readyTossPayment,
  refundTossPayment,
} from "./api";
import type {
  PaymentConfirmRequest,
  PaymentReadyRequest,
  PaymentRefundRequest,
} from "./types";

export function useReadyTossPayment() {
  return useMutation({
    mutationFn: (request: PaymentReadyRequest) => readyTossPayment(request),
  });
}

/**
 * Toss 성공 콜백으로 받은 값으로 결제 승인을 요청한다.
 *
 * 마운트 시 한 번 실행되는 성격이라 mutation 이 아니라 query 로 둔다. mutation 은 결과 상태를
 * 옵저버 자신이 들고 있어서, StrictMode 가 구독을 해제했다 다시 붙이는 사이에 성공 알림을
 * 놓친다(개발 모드에서 결과 화면이 뜨지 않는다). query 는 구독할 때 캐시에서 상태를 다시
 * 읽으므로 같은 상황에서 스스로 복구된다.
 *
 * POST 지만 재요청되면 안 되므로 재시도와 자동 refetch 를 모두 끈다. 같은 콜백 파라미터로
 * 다시 마운트되면 캐시된 결과를 써서 중복 승인 요청이 나가지 않는다.
 */
export function useConfirmTossPayment(request: PaymentConfirmRequest, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.tossConfirm(request.paymentKey, request.orderId, request.amount),
    queryFn: () => confirmTossPayment(request),
    enabled,
    retry: false,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useMyPayments(size = 20) {
  return useInfiniteQuery({
    queryKey: queryKeys.myPayments(),
    queryFn: ({ pageParam }) => getMyPayments({ page: pageParam, size }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.hasNext ? lastPage.page + 1 : undefined,
  });
}

export function useRefundTossPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: PaymentRefundRequest) => refundTossPayment(request),
    // 환불은 결제 CANCELED + 예약 REFUNDED로 이어지므로 두 목록을 모두 무효화한다.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myPayments() });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.myReservations(),
      });
      void queryClient.invalidateQueries({ predicate: isSeatsQuery });
    },
  });
}

export function usePayment(paymentId: number, enabled: boolean) {
  return useQuery({
    queryKey: ["payments", "detail", paymentId],
    queryFn: () => getPayment(paymentId),
    enabled,
    refetchInterval: enabled ? 3_000 : false,
  });
}
