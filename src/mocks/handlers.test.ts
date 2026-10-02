import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { handlers } from "./handlers";

const server = setupServer(...handlers);
const baseUrl =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080/api";
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  vi.restoreAllMocks();
  server.resetHandlers();
});
afterAll(() => server.close());

async function post(path: string, body: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer test",
    },
    body: JSON.stringify(body),
  });
}

it.each([
  [999999, 404, "SCHEDULE_SEAT_NOT_FOUND"],
  [102002, 400, "SCHEDULE_SEAT_MISMATCH"],
  [101001, 409, "SCHEDULE_SEAT_NOT_AVAILABLE"],
])(
  "mock seat %s follows the backend status/code contract",
  async (seatId, status, code) => {
    const response = await post("/reservations/hold", {
      scheduleId: 101,
      scheduleSeatIds: [seatId],
    });
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ code });
  },
);

it("missing event and reservation respond with 404", async () => {
  for (const path of ["/events/999999", "/reservations/999999"]) {
    const response = await fetch(`${baseUrl}${path}`, {
      headers: { Authorization: "Bearer test" },
    });
    expect(response.status).toBe(404);
  }
});

it.each([false, true])(
  "expired hold responds with expiry code after state update=%s",
  async (stateUpdated) => {
    const held = await post("/reservations/hold", {
      scheduleId: 101,
      scheduleSeatIds: [stateUpdated ? 101003 : 101002],
    });
    expect(held.status).toBe(200);
    const { data } = await held.json();
    vi.spyOn(Date, "now").mockReturnValue(
      new Date(data.holdExpiredAt).getTime() + 1,
    );
    if (stateUpdated) {
      const refreshed = await fetch(`${baseUrl}/reservations/${data.id}`, {
        headers: { Authorization: "Bearer test" },
      });
      expect(await refreshed.json()).toMatchObject({
        data: { status: "EXPIRED" },
      });
    }
    const ready = await post("/payments/toss/ready", {
      reservationId: data.id,
    });
    expect(ready.status).toBe(409);
    expect(await ready.json()).toMatchObject({
      code: "RESERVATION_HOLD_EXPIRED",
    });
  },
);
