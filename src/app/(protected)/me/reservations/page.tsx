"use client";

import { ApiError } from "@/shared/api/api-client";
import { ReservationSummaryCard } from "@/features/reservations/components/reservation-summary-card";
import {
  useCancelReservation,
  useMyReservations,
} from "@/features/reservations/queries";
import { useInfiniteScroll } from "@/shared/hooks/use-infinite-scroll";

export default function MyReservationsPage() {
  const {
    data,
    isPending,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useMyReservations();
  const cancelMutation = useCancelReservation();

  const sentinelRef = useInfiniteScroll({
    hasMore: Boolean(hasNextPage),
    isLoading: isFetchingNextPage,
    onLoadMore: () => void fetchNextPage(),
  });

  const reservations = data?.pages.flatMap((page) => page.content) ?? [];

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
        내 예약
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        선점 중인 좌석과 예약 내역을 확인하세요.
      </p>

      {cancelMutation.isError ? (
        <div className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {getCancelErrorMessage(cancelMutation.error)}
        </div>
      ) : null}

      <div className="mt-6">
        {isPending ? (
          <SkeletonList />
        ) : isError ? (
          <EmptyState
            title="예약을 불러오지 못했어요"
            desc={
              error instanceof Error
                ? error.message
                : "잠시 후 다시 시도해 주세요."
            }
          />
        ) : reservations.length === 0 ? (
          <EmptyState
            title="예약이 없어요"
            desc="이벤트에서 좌석을 선점하면 여기에 표시됩니다."
          />
        ) : (
          <>
            <ul className="grid gap-3">
              {reservations.map((reservation) => (
                <ReservationSummaryCard
                  key={reservation.id}
                  reservation={reservation}
                  onCancel={(id) => cancelMutation.mutate(id)}
                  isCancelling={
                    cancelMutation.isPending &&
                    cancelMutation.variables === reservation.id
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

function getCancelErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 409) {
    return "이미 만료되었거나 취소할 수 없는 예약입니다. 목록을 새로고침했습니다.";
  }
  return error instanceof Error
    ? error.message
    : "예약 취소에 실패했습니다. 잠시 후 다시 시도해 주세요.";
}

function SkeletonList() {
  return (
    <div className="grid gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="h-24 animate-pulse rounded-xl border border-zinc-200 bg-white"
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
