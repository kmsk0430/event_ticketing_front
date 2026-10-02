"use client";

import { useState } from "react";
import { EventCard } from "@/features/events/components/event-card";
import { useEvents } from "@/features/events/queries";
import { getErrorMessage } from "@/shared/api/error-message";
import { PageContainer } from "@/shared/ui/page-container";

const PAGE_SIZE = 8;

export default function EventsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [title, setTitle] = useState<string>("");
  const [page, setPage] = useState(0);

  const { data, isPending, isError, error } = useEvents({
    title: title || undefined,
    page,
    size: PAGE_SIZE,
  });

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setPage(0);
    setTitle(searchInput.trim());
  };

  return (
    <PageContainer as="main" className="py-8">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
        이벤트
      </h1>
      <p className="mt-1 text-sm text-zinc-500">보고 싶은 공연을 선택하세요.</p>

      {/* 검색 */}
      <form onSubmit={submitSearch} className="mt-5 flex gap-2">
        <input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="제목으로 검색…"
          className="flex-1 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-indigo-500"
        />
        <button
          type="submit"
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
        >
          검색
        </button>
      </form>

      {/* 본문 상태별 렌더 */}
      <div className="mt-6">
        {isPending ? (
          <SkeletonGrid />
        ) : isError ? (
          <EmptyState
            title="목록을 불러오지 못했어요"
            desc={getErrorMessage(error, {
              fallback: "잠시 후 다시 시도해 주세요.",
            })}
          />
        ) : data.content.length === 0 ? (
          <EmptyState
            title="이벤트가 없어요"
            desc={
              title
                ? `'${title}' 검색 결과가 없습니다.`
                : "등록된 이벤트가 없습니다."
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
              {data.content.map((event, i) => (
                <EventCard key={event.id} event={event} index={i} />
              ))}
            </div>
            <Pager
              page={page}
              hasNext={data.hasNext}
              totalPages={data.totalPages}
              onPrev={() => setPage((p) => Math.max(0, p - 1))}
              onNext={() => setPage((p) => p + 1)}
            />
          </>
        )}
      </div>
    </PageContainer>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
      {Array.from({ length: PAGE_SIZE }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-2xl border border-zinc-200 bg-white"
        >
          <div className="h-28 animate-pulse bg-zinc-200" />
          <div className="space-y-2 p-3.5">
            <div className="h-4 w-2/3 animate-pulse rounded bg-zinc-200" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-zinc-100" />
          </div>
        </div>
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

function Pager({
  page,
  hasNext,
  totalPages,
  onPrev,
  onNext,
}: {
  page: number;
  hasNext: boolean;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="mt-6 flex items-center justify-center gap-3 text-sm">
      <button
        onClick={onPrev}
        disabled={page === 0}
        className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-zinc-700 disabled:opacity-40"
      >
        이전
      </button>
      <span className="text-zinc-500">
        {page + 1} / {totalPages}
      </span>
      <button
        onClick={onNext}
        disabled={!hasNext}
        className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-zinc-700 disabled:opacity-40"
      >
        다음
      </button>
    </div>
  );
}
