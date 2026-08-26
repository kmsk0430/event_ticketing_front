import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/stores/auth-store";
import { getSalesSummary } from "./api";

describe("sales summary api", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ accessToken: "admin-token" });
  });

  it("loads a period and grouping sales summary with authentication", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            data: {
              approvalAmount: 10000,
              refundAmount: 2000,
              netSales: 8000,
              breakdowns: [],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    await getSalesSummary({
      from: "2026-08-01",
      to: "2026-08-31",
      groupBy: "SCHEDULE",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/admin/sales-summary?from=2026-08-01&to=2026-08-31&groupBy=SCHEDULE",
      ),
      expect.objectContaining({ credentials: "include" }),
    );
    const options = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(options.headers).get("Authorization")).toBe(
      "Bearer admin-token",
    );
  });
});
