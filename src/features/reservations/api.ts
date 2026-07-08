import { authedClient } from "@/shared/api/authed-client";
import type { PageResponse } from "@/shared/api/types";
import type {
  HoldReservationRequest,
  HoldReservationResponse,
  ReservationResponse,
  ReservationSummary,
} from "./types";

export function holdReservation(
  body: HoldReservationRequest,
): Promise<HoldReservationResponse> {
  return authedClient<HoldReservationResponse>("/reservations/hold", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type MyReservationsParams = {
  page?: number;
  size?: number;
};

export function getMyReservations({
  page = 0,
  size = 20,
}: MyReservationsParams = {}): Promise<PageResponse<ReservationSummary>> {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(page));
  searchParams.set("size", String(size));

  return authedClient<PageResponse<ReservationSummary>>(
    `/reservations/me?${searchParams.toString()}`,
  );
}

// HOLD 예약의 결제 전 취소. 요청 body는 없고 갱신된 예약을 돌려받는다.
export function cancelReservation(
  reservationId: number,
): Promise<ReservationResponse> {
  return authedClient<ReservationResponse>(
    `/reservations/${reservationId}/cancel`,
    { method: "PATCH" },
  );
}
