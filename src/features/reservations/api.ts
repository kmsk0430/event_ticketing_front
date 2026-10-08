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

// 예약 단건 조회. 결제 승인이 202로 돌아온 뒤 RESERVED 전환을 확인하는 폴링에 쓴다.
export function getReservation(
  reservationId: number,
): Promise<ReservationResponse> {
  return authedClient<ReservationResponse>(`/reservations/${reservationId}`);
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

// 이 회차에서 내가 가진 HOLD 예약. 이벤트 화면의 "내 선점" 패널과 선점 취소 버튼이 쓴다.
export function getMyHolds(scheduleId: number): Promise<ReservationSummary[]> {
  return authedClient<ReservationSummary[]>(
    `/reservations/me/holds?scheduleId=${scheduleId}`,
  );
}
