import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { confirmTossPayment } from "@/features/payments/api";
import type { PaymentResponse } from "@/features/payments/types";
import { getReservation } from "@/features/reservations/api";
import type { ReservationStatus } from "@/features/reservations/types";
import { TossSuccessClient } from "./success-client";

vi.mock("@/features/payments/api", () => ({ confirmTossPayment: vi.fn() }));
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
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the completed result when confirm finalized the reservation", async () => {
    vi.mocked(confirmTossPayment).mockResolvedValue({
      payment,
      reservationFinalized: true,
    });

    renderSuccess();

    expect(await screen.findByText("결제가 완료되었습니다.")).toBeInTheDocument();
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

    expect(await screen.findByText("결제가 완료되었습니다.")).toBeInTheDocument();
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
      await screen.findByText(/결제가 자동으로 취소되었습니다/),
    ).toBeInTheDocument();
  });
});
