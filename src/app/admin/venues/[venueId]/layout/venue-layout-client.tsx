"use client";

import Link from "next/link";
import { VenueLayoutEditor } from "@/features/admin-catalog/layout/venue-layout-editor";
import {
  useAdminVenueSeats,
  useAdminVenues,
} from "@/features/admin-catalog/queries";
import { getAdminErrorMessage } from "@/shared/api/error-message";

export function VenueLayoutClient({ venueId }: { venueId: number }) {
  const venues = useAdminVenues();
  const seats = useAdminVenueSeats(Number.isFinite(venueId) ? venueId : null);
  const venue = venues.data?.find((item) => item.id === venueId);

  return (
    <main>
      <Link
        href="/admin/catalog"
        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
      >
        ← 상품 관리
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950">
            {venue ? `${venue.name} 좌석 배치` : "좌석 배치"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            템플릿으로 구역을 만들어 캔버스에 놓고, 좌석을 끌어 옮기거나 여러
            개를 골라 한 번에 바꿉니다.
          </p>
        </div>
        {venue && !venue.active ? (
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-500">
            비활성 공연장
          </span>
        ) : null}
      </div>

      <div className="mt-6">
        {seats.isPending ? (
          <p className="text-sm text-zinc-500">좌석을 불러오는 중…</p>
        ) : seats.isError ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {getAdminErrorMessage(seats.error, {
              fallback: "좌석을 불러오지 못했습니다.",
            })}
          </p>
        ) : (
          <VenueLayoutEditor venueId={venueId} seats={seats.data} />
        )}
      </div>
    </main>
  );
}
