import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { isSeatsQuery, queryKeys } from "@/shared/api/query-keys";
import {
  confirmTossPayment,
  getMyPayments,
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

export function useConfirmTossPayment() {
  return useMutation({
    mutationFn: (request: PaymentConfirmRequest) => confirmTossPayment(request),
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
