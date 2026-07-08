import { authedClient } from "@/shared/api/authed-client";
import type { HoldReservationRequest, HoldReservationResponse } from "./types";

export function holdReservation(
  body: HoldReservationRequest,
): Promise<HoldReservationResponse> {
  return authedClient<HoldReservationResponse>("/reservations/hold", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
