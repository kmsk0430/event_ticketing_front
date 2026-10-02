import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PaymentSummaryCard } from "./payment-summary-card";
import type { PaymentSummary } from "../types";

const payment: PaymentSummary = {
  paymentId: 1,
  reservationId: 10,
  orderId: "reservation-10-x",
  amount: 55000,
  status: "APPROVED",
  provider: "TOSS",
  scheduleStartsAt: new Date(Date.now() + 86_400_000).toISOString(),
  eventTitle: "테스트 공연",
  section: "A",
  rowName: "1",
  seatNumber: "1",
  seatType: "NORMAL",
  seatLabels: ["A 1열 1번"],
  method: "카드",
  cardIssuerCode: null,
  cardIssuerName: null,
  cardType: null,
  easyPayProvider: null,
};

describe("PaymentSummaryCard 환불 확인", () => {
  it("환불 버튼은 바로 환불하지 않고 확인 단계를 보여 준다", () => {
    const onRefund = vi.fn();
    render(
      <ul>
        <PaymentSummaryCard
          payment={payment}
          onRefund={onRefund}
          isRefunding={false}
        />
      </ul>,
    );

    fireEvent.click(screen.getByRole("button", { name: "환불" }));

    expect(onRefund).not.toHaveBeenCalled();
    expect(screen.getByRole("group", { name: "환불 확인" })).toHaveTextContent(
      "55,000원을 환불할까요?",
    );
    expect(screen.getByRole("group", { name: "환불 확인" })).toHaveTextContent(
      "A 1열 1번",
    );
  });

  it("환불 확정을 누르면 예약 ID로 환불을 요청한다", () => {
    const onRefund = vi.fn();
    render(
      <ul>
        <PaymentSummaryCard
          payment={payment}
          onRefund={onRefund}
          isRefunding={false}
        />
      </ul>,
    );

    fireEvent.click(screen.getByRole("button", { name: "환불" }));
    fireEvent.click(screen.getByRole("button", { name: "환불 확정" }));

    expect(onRefund).toHaveBeenCalledWith(10);
    expect(
      screen.queryByRole("group", { name: "환불 확인" }),
    ).not.toBeInTheDocument();
  });

  it("돌아가기를 누르면 환불하지 않고 확인 단계를 닫는다", () => {
    const onRefund = vi.fn();
    render(
      <ul>
        <PaymentSummaryCard
          payment={payment}
          onRefund={onRefund}
          isRefunding={false}
        />
      </ul>,
    );

    fireEvent.click(screen.getByRole("button", { name: "환불" }));
    fireEvent.click(screen.getByRole("button", { name: "돌아가기" }));

    expect(onRefund).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("group", { name: "환불 확인" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "환불" })).toBeInTheDocument();
  });

  it("환불이 끝나 상태가 바뀌면 확인 단계도 사라진다", () => {
    const onRefund = vi.fn();
    const { rerender } = render(
      <ul>
        <PaymentSummaryCard
          payment={payment}
          onRefund={onRefund}
          isRefunding={false}
        />
      </ul>,
    );
    fireEvent.click(screen.getByRole("button", { name: "환불" }));

    rerender(
      <ul>
        <PaymentSummaryCard
          payment={{ ...payment, status: "CANCELED" }}
          onRefund={onRefund}
          isRefunding={false}
        />
      </ul>,
    );

    expect(
      screen.queryByRole("group", { name: "환불 확인" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("환불됨")).toBeInTheDocument();
  });
});
