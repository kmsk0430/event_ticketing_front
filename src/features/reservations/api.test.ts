import { describe, expect, it, vi } from "vitest";
import {
  cancelReservation,
  getMyReservations,
  holdReservation,
} from "@/features/reservations/api";
import { authedClient } from "@/shared/api/authed-client";

vi.mock("@/shared/api/authed-client", () => ({
  authedClient: vi.fn(),
}));

describe("reservation api", () => {
  it("holds a selected schedule seat through the authenticated client", async () => {
    vi.mocked(authedClient).mockResolvedValue({
      id: 1,
      memberId: 1,
      scheduleId: 101,
      scheduleSeatId: 101001,
      status: "HOLD",
      holdExpiredAt: "2026-08-01T10:05:00.000Z",
    });

    await expect(
      holdReservation({ scheduleId: 101, scheduleSeatId: 101001 }),
    ).resolves.toMatchObject({
      id: 1,
      status: "HOLD",
    });

    expect(authedClient).toHaveBeenCalledWith("/reservations/hold", {
      method: "POST",
      body: JSON.stringify({ scheduleId: 101, scheduleSeatId: 101001 }),
    });
  });

  it("fetches my reservations with paging params", async () => {
    vi.mocked(authedClient).mockResolvedValue({
      content: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 1,
      hasNext: false,
    });

    await getMyReservations({ page: 2, size: 5 });

    expect(authedClient).toHaveBeenCalledWith("/reservations/me?page=2&size=5");
  });

  it("cancels a hold reservation via PATCH without a body", async () => {
    vi.mocked(authedClient).mockResolvedValue({
      id: 1000,
      memberId: 1,
      scheduleId: 10,
      scheduleSeatId: 100,
      status: "CANCELED",
      holdExpiredAt: "2026-08-01T10:05:00.000Z",
    });

    await cancelReservation(1000);

    expect(authedClient).toHaveBeenCalledWith("/reservations/1000/cancel", {
      method: "PATCH",
    });
  });
});
