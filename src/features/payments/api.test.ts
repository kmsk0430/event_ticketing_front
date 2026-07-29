import { describe, expect, it, vi } from "vitest";
import {
  confirmTossPayment,
  getMyPayments,
  readyTossPayment,
  refundTossPayment,
} from "@/features/payments/api";
import { authedClient, authedRequest } from "@/shared/api/authed-client";

vi.mock("@/shared/api/authed-client", () => ({
  authedClient: vi.fn(),
  authedRequest: vi.fn(),
}));

// confirm 응답 본문. 200(확정 완료)과 202(확정 진행 중)가 동일하다.
const approvedPayment = {
  paymentId: 2000,
  reservationId: 1000,
  orderId: "reservation-1000-order",
  paymentKey: "payment-key",
  amount: 10000,
  status: "APPROVED",
  provider: "TOSS",
};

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
    vi.mocked(authedRequest).mockResolvedValue({
      data: approvedPayment,
      httpStatus: 200,
    });

    const outcome = await confirmTossPayment({
      paymentKey: "payment-key",
      orderId: "reservation-1000-order",
      amount: 10000,
    });

    expect(authedRequest).toHaveBeenCalledWith("/payments/toss/confirm", {
      method: "POST",
      body: JSON.stringify({
        paymentKey: "payment-key",
        orderId: "reservation-1000-order",
        amount: 10000,
      }),
    });
    expect(outcome.reservationFinalized).toBe(true);
    expect(outcome.payment).toEqual(approvedPayment);
  });

  // 202는 결제 승인은 끝났지만 예약 확정이 자동 복구로 넘어간 상태다.
  // 성공 응답이라 예외가 나지 않으므로 상태로만 구분된다.
  it("marks the reservation as not finalized when confirm returns 202", async () => {
    vi.mocked(authedRequest).mockResolvedValue({
      data: approvedPayment,
      httpStatus: 202,
    });

    const outcome = await confirmTossPayment({
      paymentKey: "payment-key",
      orderId: "reservation-1000-order",
      amount: 10000,
    });

    expect(outcome.reservationFinalized).toBe(false);
    // 결제 자체는 승인 상태다. 실패로 다루면 안 된다.
    expect(outcome.payment.status).toBe("APPROVED");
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
