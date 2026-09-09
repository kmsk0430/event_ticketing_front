"use client";

import { ApiError } from "@/shared/api/api-client";
import { PaymentSummaryCard } from "@/features/payments/components/payment-summary-card";
import {
  useMyPayments,
  useRefundTossPayment,
} from "@/features/payments/queries";
import { useInfiniteScroll } from "@/shared/hooks/use-infinite-scroll";

export default function MyPaymentsPage() {
  const {
    data,
    isPending,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useMyPayments();
  const refundMutation = useRefundTossPayment();

  const sentinelRef = useInfiniteScroll({
    hasMore: Boolean(hasNextPage),
    isLoading: isFetchingNextPage,
    onLoadMore: () => void fetchNextPage(),
  });

  const payments = data?.pages.flatMap((page) => page.content) ?? [];

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
        내 결제
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        결제 내역을 확인하고 환불할 수 있습니다.
      </p>

      {refundMutation.isError ? (
        <div className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {getRefundErrorMessage(refundMutation.error)}
        </div>
      ) : null}

      <div className="mt-6">
        {isPending ? (
          <SkeletonList />
        ) : isError ? (
          <EmptyState
            title="결제를 불러오지 못했어요"
            desc={
              error instanceof Error
                ? error.message
                : "잠시 후 다시 시도해 주세요."
            }
          />
        ) : payments.length === 0 ? (
          <EmptyState
            title="결제 내역이 없어요"
            desc="결제를 완료하면 여기에 표시됩니다."
          />
        ) : (
          <>
            <ul className="grid gap-3">
              {payments.map((payment) => (
                <PaymentSummaryCard
                  key={payment.paymentId}
                  payment={payment}
                  onRefund={(reservationId) =>
                    refundMutation.mutate({ reservationId })
                  }
                  isRefunding={
                    refundMutation.isPending &&
                    refundMutation.variables?.reservationId ===
                      payment.reservationId
                  }
                />
              ))}
            </ul>
            <div ref={sentinelRef} className="h-8" />
            {isFetchingNextPage ? (
              <p className="py-2 text-center text-sm text-zinc-400">
                더 불러오는 중…
              </p>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}

function getRefundErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 409) {
    if (error.message.includes("after the event has started")) {
      return "공연이 시작된 회차는 환불할 수 없습니다.";
    }
    return "환불할 수 없는 결제 상태입니다. 목록을 새로고침했습니다.";
  }
  return error instanceof Error
    ? error.message
    : "환불에 실패했습니다. 잠시 후 다시 시도해 주세요.";
}

function SkeletonList() {
  return (
    <div className="grid gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="h-28 animate-pulse rounded-xl border border-zinc-200 bg-white"
        />
      ))}
    </div>
  );
}

function EmptyState({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center">
      <p className="text-sm font-bold text-zinc-900">{title}</p>
      <p className="mt-1 text-sm text-zinc-500">{desc}</p>
    </div>
  );
}
