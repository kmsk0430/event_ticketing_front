import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { confirmTossPayment, getPayment } from "@/features/payments/api";
import type { PaymentResponse } from "@/features/payments/types";
import { getReservation } from "@/features/reservations/api";
import type { ReservationStatus } from "@/features/reservations/types";
import { TossSuccessClient } from "./success-client";

vi.mock("@/features/payments/api", () => ({
  confirmTossPayment: vi.fn(),
  getPayment: vi.fn(),
}));
vi.mock("@/features/reservations/api", () => ({ getReservation: vi.fn() }));

const payment = {
  paymentId: 2000,
  reservationId: 1000,
  orderId: "reservation-1000-order",
  paymentKey: "payment-key",
  amount: 90000,
  status: "APPROVED",
  provider: "TOSS",
  method: null,
  cardIssuerCode: null,
  cardIssuerName: null,
  cardAcquirerCode: null,
  cardAcquirerName: null,
  cardNumber: null,
  cardType: null,
  installmentPlanMonths: null,
  receiptUrl: null,
  approvedAt: null,
  easyPayProvider: null,
} satisfies PaymentResponse;

function reservation(status: ReservationStatus) {
  return {
    id: 1000,
    memberId: 1,
    scheduleId: 1,
    scheduleSeatId: 1,
    status,
    holdExpiredAt: "2026-08-05T18:00:00",
  };
}

// StrictMode 로 감싸 개발 모드와 같은 이중 마운트 상황을 재현한다.
// 승인 요청을 마운트 이펙트에서 시작하면 이 조건에서 결과가 화면에 반영되지 않았다.
function renderSuccess() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <TossSuccessClient
          paymentKey="payment-key"
          orderId="reservation-1000-order"
          amount={90000}
        />
      </QueryClientProvider>
    </StrictMode>,
  );
}

describe("TossSuccessClient", () => {
  afterEach(() => vi.restoreAllMocks());
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getPayment).mockResolvedValue(payment);
  });

  it("shows the completed result when confirm finalized the reservation", async () => {
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment,
      reservationFinalized: true,
    });

    renderSuccess();

    expect(
      await screen.findByText("결제가 완료되었습니다."),
    ).toBeInTheDocument();
    expect(screen.getByText("예약 #1000")).toBeInTheDocument();
    // 확정까지 끝났으므로 예약을 따로 조회하지 않는다.
    expect(getReservation).not.toHaveBeenCalled();
  });

  // StrictMode 는 마운트 이펙트를 두 번 실행한다. 승인 요청이 중복되면 이미 승인된 결제에
  // 두 번째 요청이 나가므로, 한 번만 나가는지 확인한다.
  it("requests confirm only once under StrictMode", async () => {
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment,
      reservationFinalized: true,
    });

    renderSuccess();
    await screen.findByText("결제가 완료되었습니다.");

    expect(confirmTossPayment).toHaveBeenCalledTimes(1);
  });

  it("shows the pending notice while the reservation is being finalized", async () => {
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment,
      reservationFinalized: false,
    });
    vi.mocked(getReservation).mockResolvedValue(reservation("PAYMENT_PENDING"));

    renderSuccess();

    expect(
      await screen.findByText(/예약을 확정하는 중입니다/),
    ).toBeInTheDocument();
    // 202 는 실패가 아니다. 재결제를 유도하는 문구가 없어야 한다.
    expect(screen.queryByText(/결제 승인에 실패/)).not.toBeInTheDocument();
  });

  it("switches to the completed result once the reservation becomes RESERVED", async () => {
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment,
      reservationFinalized: false,
    });
    vi.mocked(getReservation).mockResolvedValue(reservation("RESERVED"));

    renderSuccess();

    expect(
      await screen.findByText("결제가 완료되었습니다."),
    ).toBeInTheDocument();
    expect(getReservation).toHaveBeenCalledWith(1000);
  });

  it("guides to the refund history when the reservation was compensated", async () => {
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment,
      reservationFinalized: false,
    });
    vi.mocked(getReservation).mockResolvedValue(reservation("CANCELED"));

    renderSuccess();

    expect(
      await screen.findByText(/예약이 취소되었습니다/),
    ).toBeInTheDocument();
  });
  it("does not claim approval for an uncertain 202", async () => {
    const uncertain = { ...payment, status: "CONFIRMING" as const };
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment: uncertain,
      reservationFinalized: false,
    });
    vi.mocked(getPayment).mockResolvedValue(uncertain);
    vi.mocked(getReservation).mockResolvedValue(reservation("PAYMENT_PENDING"));
    renderSuccess();
    expect(
      await screen.findByText(/결제 결과를 확인하고 있습니다/),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/결제가 승인되었습니다|결제가 완료되었습니다/),
    ).not.toBeInTheDocument();
  });

  it.each(["HOLD", "EXPIRED"] as const)(
    "shows unsuccessful booking for %s after uncertain approval",
    async (status) => {
      vi.mocked(confirmTossPayment).mockResolvedValue({
        payment: { ...payment, status: "CONFIRMING" },
        reservationFinalized: false,
      });
      vi.mocked(getReservation).mockResolvedValue(reservation(status));
      renderSuccess();
      expect(
        await screen.findByText(/예매가 완료되지 않았습니다/),
      ).toBeInTheDocument();
    },
  );

  it("does not claim success when polling fails", async () => {
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment,
      reservationFinalized: false,
    });
    vi.mocked(getReservation).mockRejectedValue(new Error("network"));
    renderSuccess();
    expect(
      await screen.findByText(/결과 확인이 지연되고 있습니다/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/결제는 정상 처리/)).not.toBeInTheDocument();
  });

  it("shows neutral guidance when the polling deadline expires", async () => {
    const originalTimeout = globalThis.setTimeout;
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((
      handler: () => void,
      delay?: number,
    ) =>
      originalTimeout(
        handler,
        delay === 60_000 ? 20 : delay,
      )) as typeof setTimeout);
    const uncertain = { ...payment, status: "CONFIRMING" as const };
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment: uncertain,
      reservationFinalized: false,
    });
    vi.mocked(getPayment).mockResolvedValue(uncertain);
    vi.mocked(getReservation).mockResolvedValue(reservation("PAYMENT_PENDING"));
    renderSuccess();
    expect(
      await screen.findByText(/결과 확인이 지연되고 있습니다/),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/결제가 완료되었습니다|결제는 정상 처리/),
    ).not.toBeInTheDocument();
  });

  it("uses the latest payment status to distinguish approval from uncertainty", async () => {
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment: { ...payment, status: "CONFIRMING" },
      reservationFinalized: false,
    });
    vi.mocked(getPayment).mockResolvedValue(payment);
    vi.mocked(getReservation).mockResolvedValue(reservation("PAYMENT_PENDING"));
    renderSuccess();
    expect(
      await screen.findByText(/결제가 승인되었습니다/),
    ).toBeInTheDocument();
  });

  it("shows approval failure even while the reservation query still returns pending", async () => {
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment: { ...payment, status: "CONFIRMING" },
      reservationFinalized: false,
    });
    vi.mocked(getPayment).mockResolvedValue({
      ...payment,
      status: "CONFIRM_FAILED",
    });
    vi.mocked(getReservation).mockResolvedValue(reservation("PAYMENT_PENDING"));
    renderSuccess();
    expect(
      await screen.findByText(/예매가 완료되지 않았습니다/),
    ).toBeInTheDocument();
  });
});
