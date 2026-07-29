import { useMutation, useQueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/shared/api/query-keys";
import {
  RESERVATION_POLL_INTERVAL_MS,
  nextReservationPollInterval,
  useCancelReservation,
} from "./queries";
import type { ReservationResponse } from "./types";

vi.mock("@tanstack/react-query", async () => {
  const actual = await vi.importActual<typeof import("@tanstack/react-query")>(
    "@tanstack/react-query",
  );

  return {
    ...actual,
    useMutation: vi.fn((options: unknown) => options),
    useQueryClient: vi.fn(),
  };
});

describe("reservation queries", () => {
  it("invalidates my reservations and the canceled schedule seats", () => {
    const invalidateQueries = vi.fn();
    vi.mocked(useQueryClient).mockReturnValue({
      invalidateQueries,
    } as unknown as ReturnType<typeof useQueryClient>);

    const mutation = useCancelReservation() as unknown as {
      onSuccess: (reservation: ReservationResponse) => void;
      onSettled: () => void;
    };

    mutation.onSuccess({
      id: 1000,
      memberId: 1,
      scheduleId: 10,
      scheduleSeatId: 100,
      status: "CANCELED",
      holdExpiredAt: "2026-08-01T10:05:00.000Z",
    });
    mutation.onSettled();

    expect(useMutation).toHaveBeenCalled();
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.seats(10),
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.myReservations(),
    });
  });

  // 결제 승인이 202로 온 뒤 예약이 확정되는지 지켜보는 폴링 정책.
  describe("reservation polling interval", () => {
    it("keeps polling while the reservation stays PAYMENT_PENDING", () => {
      expect(
        nextReservationPollInterval({
          pollUntilSettled: true,
          pollingExpired: false,
          status: "PAYMENT_PENDING",
        }),
      ).toBe(RESERVATION_POLL_INTERVAL_MS);
    });

    it("stops once the reservation is settled", () => {
      for (const status of ["RESERVED", "CANCELED", "REFUNDED"] as const) {
        expect(
          nextReservationPollInterval({
            pollUntilSettled: true,
            pollingExpired: false,
            status,
          }),
        ).toBe(false);
      }
    });

    // 복구는 최대 15분까지 갈 수 있어 화면에서 계속 기다릴 수 없다. 실패 판정이 아니라 대기 중단이다.
    it("stops after the polling deadline even if still pending", () => {
      expect(
        nextReservationPollInterval({
          pollUntilSettled: true,
          pollingExpired: true,
          status: "PAYMENT_PENDING",
        }),
      ).toBe(false);
    });

    it("does not poll when confirm already finalized the reservation", () => {
      expect(
        nextReservationPollInterval({
          pollUntilSettled: false,
          pollingExpired: false,
          status: "PAYMENT_PENDING",
        }),
      ).toBe(false);
    });
  });
});
