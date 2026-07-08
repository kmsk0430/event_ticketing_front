import { describe, expect, it, vi } from "vitest";
import {
  confirmTossPayment,
  getMyPayments,
  readyTossPayment,
  refundTossPayment,
} from "@/features/payments/api";
import { authedClient } from "@/shared/api/authed-client";

vi.mock("@/shared/api/authed-client", () => ({
  authedClient: vi.fn(),
}));

describe("payment api", () => {
  it("requests Toss payment readiness with the reservation id", async () => {
    vi.mocked(authedClient).mockResolvedValue({
      paymentId: 2000,
      reservationId: 1000,
      orderId: "reservation-1000-order",
      amount: 10000,
      status: "READY",
      clientKey: "test-client-key",
      orderName: "Reservation 1000",
      successUrl: "http://localhost:3001/payments/toss/success",
      failUrl: "http://localhost:3001/payments/toss/fail",
    });

    await readyTossPayment({ reservationId: 1000 });

    expect(authedClient).toHaveBeenCalledWith("/payments/toss/ready", {
      method: "POST",
      body: JSON.stringify({ reservationId: 1000 }),
    });
  });

  it("confirms Toss payment with the callback values", async () => {
    vi.mocked(authedClient).mockResolvedValue({
      paymentId: 2000,
      reservationId: 1000,
      orderId: "reservation-1000-order",
      paymentKey: "payment-key",
      amount: 10000,
      status: "APPROVED",
      provider: "TOSS",
    });

    await confirmTossPayment({
      paymentKey: "payment-key",
      orderId: "reservation-1000-order",
      amount: 10000,
    });

    expect(authedClient).toHaveBeenCalledWith("/payments/toss/confirm", {
      method: "POST",
      body: JSON.stringify({
        paymentKey: "payment-key",
        orderId: "reservation-1000-order",
        amount: 10000,
      }),
    });
  });

  it("refunds a payment by reservation id", async () => {
    vi.mocked(authedClient).mockResolvedValue({
      paymentId: 2000,
      reservationId: 1000,
      orderId: "reservation-1000-order",
      paymentKey: "payment-key",
      amount: 10000,
      status: "CANCELED",
      provider: "TOSS",
    });

    await refundTossPayment({ reservationId: 1000 });

    expect(authedClient).toHaveBeenCalledWith("/payments/toss/refund", {
      method: "POST",
      body: JSON.stringify({ reservationId: 1000 }),
    });
  });

  it("fetches my payments with paging params", async () => {
    vi.mocked(authedClient).mockResolvedValue({
      content: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 1,
      hasNext: false,
    });

    await getMyPayments({ page: 1, size: 10 });

    expect(authedClient).toHaveBeenCalledWith("/payments/me?page=1&size=10");
  });
});
