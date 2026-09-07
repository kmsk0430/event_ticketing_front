import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/stores/auth-store";
import {
  createSeatGrid,
  createVenue,
  deactivateSchedule,
  getAdminVenues,
  updateEvent,
} from "./api";

describe("admin catalog api", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ accessToken: "admin-token" });
  });

  it("loads the admin venue list with authentication", async () => {
    const fetchMock = mockResponse([{ id: 1, name: "Hall", active: true }]);

    await expect(getAdminVenues()).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/venues"),
      expect.objectContaining({ credentials: "include" }),
    );
    const options = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(options.headers).get("Authorization")).toBe(
      "Bearer admin-token",
    );
  });

  it("updates an event through the management endpoint", async () => {
    const fetchMock = mockResponse({
      id: 3,
      venueId: 2,
      title: "New",
      active: true,
    });

    await updateEvent(3, { venueId: 2, title: "New" });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/events/3"),
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ venueId: 2, title: "New" }),
      }),
    );
  });

  it("creates a venue through the management endpoint", async () => {
    const fetchMock = mockResponse({
      id: 9,
      name: "Hall",
      address: "Seoul",
      active: true,
    });

    await createVenue({ name: "Hall", address: "Seoul" });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/venues"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Hall", address: "Seoul" }),
      }),
    );
  });

  it("creates seat grid rows in order and reports where a failure stopped", async () => {
    const ok = new Response(JSON.stringify({ data: [{ id: 1 }, { id: 2 }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
    const conflict = new Response(
      JSON.stringify({ status: 409, message: "Venue seat already exists." }),
      { status: 409, headers: { "Content-Type": "application/json" } },
    );
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(ok)
      .mockResolvedValueOnce(conflict);
    const row = {
      section: "A",
      startNumber: 1,
      endNumber: 2,
      startX: 60,
      gapX: 36,
      seatType: "NORMAL" as const,
    };

    await expect(
      createSeatGrid(5, [
        { ...row, rowName: "1", startY: 80 },
        { ...row, rowName: "2", startY: 112 },
      ]),
    ).rejects.toThrow(/1개 열까지 생성한 뒤 2번째 열\(2열\)에서 실패/);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/admin/venues/5/seats/bulk"),
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("deactivates a schedule without deleting it", async () => {
    const fetchMock = mockResponse({ id: 7, active: false });

    await deactivateSchedule(7);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/event-schedules/7/deactivate"),
      expect.objectContaining({ method: "PATCH" }),
    );
  });
});

function mockResponse(data: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify({ data }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
}
