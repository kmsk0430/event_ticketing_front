"use client";

import Link from "next/link";
import { useState } from "react";
import { useEventSchedules, useEvents } from "@/features/events/queries";
import { getAdminErrorMessage } from "@/shared/api/error-message";

export function AdminSchedulesClient() {
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const eventsQuery = useEvents({ page: 0, size: 100 });
  const events = eventsQuery.data?.content ?? [];
  const activeEventId = events.some((event) => event.id === selectedEventId)
    ? (selectedEventId as number)
    : (events[0]?.id ?? null);
  const schedulesQuery = useEventSchedules(activeEventId ?? Number.NaN);
  const activeEvent = events.find((event) => event.id === activeEventId);

  return (
    <main>
      <h1 className="text-xl font-semibold text-zinc-950">좌석 가격 관리</h1>
      <p className="mt-2 text-sm text-zinc-500">
        이벤트와 회차를 선택해 좌석 가격을 변경하세요.
      </p>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-5">
        <label
          htmlFor="admin-event"
          className="text-sm font-bold text-zinc-900"
        >
          이벤트
        </label>
        {eventsQuery.isPending ? (
          <div className="mt-3 h-10 animate-pulse rounded-lg bg-zinc-100" />
        ) : eventsQuery.isError ? (
          <ErrorMessage message={getErrorMessage(eventsQuery.error)} />
        ) : events.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            등록된 이벤트가 없습니다.
          </p>
        ) : (
          <select
            id="admin-event"
            value={activeEventId ?? ""}
            onChange={(event) => setSelectedEventId(Number(event.target.value))}
            className="mt-2 block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
          >
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
        )}
      </section>

      <section className="mt-5">
        <h2 className="text-sm font-bold text-zinc-900">
          {activeEvent ? `${activeEvent.title} 회차` : "회차"}
        </h2>
        {schedulesQuery.isPending && activeEventId != null ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-24 animate-pulse rounded-xl bg-zinc-100"
              />
            ))}
          </div>
        ) : schedulesQuery.isError ? (
          <ErrorMessage message={getErrorMessage(schedulesQuery.error)} />
        ) : (schedulesQuery.data ?? []).length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
            등록된 회차가 없습니다.
          </div>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {schedulesQuery.data?.map((schedule) => (
              <Link
                key={schedule.id}
                href={`/admin/schedules/${schedule.id}/seats`}
                className="rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-indigo-400 hover:bg-indigo-50"
              >
                <span className="block text-sm font-bold text-zinc-900">
                  {formatDate(schedule.startsAt)}
                </span>
                <span className="mt-1 block text-xs text-zinc-500">
                  회차 #{schedule.id}
                </span>
                <span className="mt-3 block text-sm font-semibold text-indigo-600">
                  가격 관리 →
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(value));
}
function getErrorMessage(error: unknown) {
  return getAdminErrorMessage(error, {
    fallback: "잠시 후 다시 시도해 주세요.",
  });
}
function ErrorMessage({ message }: { message: string }) {
  return (
    <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
      {message}
    </p>
  );
}
