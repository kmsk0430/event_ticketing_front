import { useMutation, useQueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/shared/api/query-keys";
import { useCancelReservation } from "./queries";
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
});
