import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/stores/auth-store";
import { getAdminSeats, updateSeatPrice, updateSectionPrice } from "./api";

describe("seat price admin api", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ accessToken: "admin-token" });
  });

  it("loads schedule seats through the authenticated admin endpoint", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ data: [] }), { status: 200 }),
      );
    expect(await getAdminSeats(13)).toEqual([]);
    expect(
      new Headers(fetchMock.mock.calls[0][1]?.headers).get("Authorization"),
    ).toBe("Bearer admin-token");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/event-schedules/13/seats"),
      expect.objectContaining({ headers: expect.any(Headers) }),
    );
  });

  it("updates an encoded section through the admin endpoint", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            scheduleId: 10,
            section: "A 구역",
            price: 20000,
            updatedCount: 8,
            skippedCount: 2,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    await expect(
      updateSectionPrice(10, "A 구역", 20000),
    ).resolves.toMatchObject({ updatedCount: 8, skippedCount: 2 });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/admin/event-schedules/10/sections/A%20%EA%B5%AC%EC%97%AD/price",
      ),
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ price: 20000 }),
        credentials: "include",
      }),
    );
    const options = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(options.headers).get("Authorization")).toBe(
      "Bearer admin-token",
    );
  });

  it("updates one schedule seat through the admin endpoint", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ data: { id: 20, price: 15000 } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(updateSeatPrice(20, 15000)).resolves.toMatchObject({
      id: 20,
      price: 15000,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/schedule-seats/20/price"),
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ price: 15000 }),
      }),
    );
  });
});
