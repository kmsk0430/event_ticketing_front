import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/stores/auth-store";
import { deactivateSchedule, getAdminVenues, updateEvent } from "./api";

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
