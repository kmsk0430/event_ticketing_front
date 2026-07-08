import { describe, expect, it, vi } from "vitest";
import { holdReservation } from "@/features/reservations/api";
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
});
