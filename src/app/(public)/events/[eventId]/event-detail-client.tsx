"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useEvent, useEventSchedules } from "@/features/events/queries";
import {
  getScheduleSaleState,
  isOnSale,
  saleStateLabel,
} from "@/features/events/sale-state";
import type { EventScheduleResponse } from "@/features/events/types";
import { SeatMap } from "@/features/seats/components/seat-map";
import { useSeats } from "@/features/seats/queries";
import { getErrorMessage as toErrorMessage } from "@/shared/api/error-message";
import { PageContainer } from "@/shared/ui/page-container";

export function EventDetailClient({ eventId }: { eventId: number }) {
  const eventQuery = useEvent(eventId);
  const schedulesQuery = useEventSchedules(eventId);
  const schedules = useMemo(
    () => schedulesQuery.data ?? [],
    [schedulesQuery.data],
  );
  const [selectedScheduleId, setSelectedScheduleId] = useState<number | null>(
    null,
  );
  // 판매 중(시작 전) 회차만 선택할 수 있다. 기본 선택도 판매 중인 첫 회차다.
  const onSaleSchedules = schedules.filter((schedule) => isOnSale(schedule));
  // 종료된 회차는 기본으로 접어 두고, 판매 중·공연 중 회차를 앞에 보여 준다(종료 회차가 앞에 길게 늘어서지 않게).
  const endedSchedules = schedules.filter(
    (schedule) => getScheduleSaleState(schedule) === "ended",
  );
  const liveSchedules = schedules.filter(
    (schedule) => getScheduleSaleState(schedule) !== "ended",
  );
  const [showEnded, setShowEnded] = useState(false);
  const activeScheduleId =
    onSaleSchedules.find((schedule) => schedule.id === selectedScheduleId)
      ?.id ??
    onSaleSchedules[0]?.id ??
    null;
  const seatsQuery = useSeats(activeScheduleId);
  const selectedSchedule = schedules.find(
    (schedule) => schedule.id === activeScheduleId,
  );

  return (
    <PageContainer as="main" className="py-8">
      <Link href="/events" className="text-sm font-semibold text-indigo-600">
        ← 이벤트 목록
      </Link>

      <section className="mt-4 rounded-xl border border-zinc-200 bg-white p-5">
        {eventQuery.isPending ? (
          <div className="space-y-3">
            <div className="h-7 w-56 animate-pulse rounded bg-zinc-200" />
            <div className="h-4 w-32 animate-pulse rounded bg-zinc-100" />
          </div>
        ) : eventQuery.isError ? (
          <ErrorState
            title="이벤트를 불러오지 못했어요"
            desc={getErrorMessage(eventQuery.error)}
          />
        ) : (
          <>
            <p className="text-sm font-semibold text-zinc-500">
              Venue #{eventQuery.data.venueId}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-zinc-900">
              {eventQuery.data.title}
            </h1>
          </>
        )}
      </section>

      <section className="mt-5 rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">회차 선택</h2>
        <div className="mt-4">
          {schedulesQuery.isPending ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-20 animate-pulse rounded-lg bg-zinc-100"
                />
              ))}
            </div>
          ) : schedulesQuery.isError ? (
            <ErrorState
              title="회차를 불러오지 못했어요"
              desc={getErrorMessage(schedulesQuery.error)}
            />
          ) : schedules.length === 0 ? (
            <EmptyState title="등록된 회차가 없습니다." />
          ) : (
            <>
              {onSaleSchedules.length === 0 ? (
                <p className="mb-3 rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-600">
                  판매 중인 회차가 없습니다. 모든 회차가 시작됐거나
                  종료됐습니다.
                </p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {liveSchedules.map((schedule) => (
                  <ScheduleButton
                    key={schedule.id}
                    schedule={schedule}
                    selected={schedule.id === activeScheduleId}
                    onClick={() => setSelectedScheduleId(schedule.id)}
                  />
                ))}
              </div>
              {endedSchedules.length > 0 ? (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setShowEnded((value) => !value)}
                    aria-expanded={showEnded}
                    className="text-xs font-semibold text-zinc-500 hover:text-zinc-800"
                  >
                    {showEnded
                      ? "종료된 회차 접기"
                      : `종료된 회차 ${endedSchedules.length}개 보기`}
                  </button>
                  {showEnded ? (
                    <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {endedSchedules.map((schedule) => (
                        <ScheduleButton
                          key={schedule.id}
                          schedule={schedule}
                          selected={false}
                          onClick={() => undefined}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>
      </section>

      <div className="mt-5">
        {selectedSchedule == null ? (
          <EmptyState
            title={
              schedules.length > 0 && onSaleSchedules.length === 0
                ? "판매가 마감된 이벤트입니다."
                : "좌석을 보려면 회차를 선택하세요."
            }
          />
        ) : seatsQuery.isPending ? (
          <div className="h-[520px] animate-pulse rounded-xl border border-zinc-200 bg-zinc-100" />
        ) : seatsQuery.isError ? (
          <ErrorState
            title="좌석을 불러오지 못했어요"
            desc={getErrorMessage(seatsQuery.error)}
          />
        ) : seatsQuery.data.length === 0 ? (
          <EmptyState title="등록된 좌석이 없습니다." />
        ) : (
          <SeatMap scheduleId={selectedSchedule.id} seats={seatsQuery.data} />
        )}
      </div>
    </PageContainer>
  );
}

function ScheduleButton({
  schedule,
  selected,
  onClick,
}: {
  schedule: EventScheduleResponse;
  selected: boolean;
  onClick: () => void;
}) {
  const date = new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(schedule.startsAt));
  const time = new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(schedule.startsAt));

  const saleState = getScheduleSaleState(schedule);
  const closed = saleState !== "upcoming";
  const stateLabel = saleStateLabel(saleState);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={closed}
      aria-label={stateLabel ? `${date} ${time} · ${stateLabel}` : undefined}
      className={[
        "rounded-lg border p-4 text-left transition",
        closed
          ? "cursor-not-allowed border-zinc-200 bg-zinc-50 text-zinc-400"
          : selected
            ? "border-indigo-600 bg-indigo-50 text-indigo-950"
            : "border-zinc-200 bg-white text-zinc-800 hover:border-indigo-300",
      ].join(" ")}
    >
      <span className="block text-sm font-bold">{date}</span>
      <span
        className={`mt-1 block text-sm ${closed ? "text-zinc-400" : "text-zinc-500"}`}
      >
        {time}
      </span>
      {stateLabel ? (
        <span className="mt-1 block text-xs font-semibold text-zinc-500">
          {stateLabel}
        </span>
      ) : null}
    </button>
  );
}

function EmptyState({ title }: { title: string }) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center text-sm font-semibold text-zinc-600">
      {title}
    </div>
  );
}

function ErrorState({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4">
      <p className="text-sm font-bold text-rose-950">{title}</p>
      <p className="mt-1 text-sm text-rose-700">{desc}</p>
    </div>
  );
}

function getErrorMessage(error: unknown) {
  return toErrorMessage(error, { fallback: "잠시 후 다시 시도해 주세요." });
}
