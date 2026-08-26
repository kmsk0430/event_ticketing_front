import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/stores/auth-store";
import { getPaymentLedgerEntries, reconcilePayment } from "./api";

describe("payment ledger api", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ accessToken: "admin-token" });
  });

  it("loads filtered ledger entries with authentication", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            content: [],
            page: 1,
            size: 20,
            totalElements: 0,
            totalPages: 0,
            hasNext: false,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    await getPaymentLedgerEntries({ entryType: "REFUND", page: 1 });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/admin/payment-ledger-entries?page=1&size=20&entryType=REFUND",
      ),
      expect.objectContaining({ credentials: "include" }),
    );
    const options = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(options.headers).get("Authorization")).toBe(
      "Bearer admin-token",
    );
  });
});

describe("payment reconciliation api", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ accessToken: "admin-token" });
  });

  it("loads one payment comparison with authentication", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ data: { lookupOutcome: "FOUND" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await reconcilePayment(10);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/admin/payments/10/reconciliation"),
      expect.objectContaining({ credentials: "include" }),
    );
    const options = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(options.headers).get("Authorization")).toBe(
      "Bearer admin-token",
    );
  });
});
