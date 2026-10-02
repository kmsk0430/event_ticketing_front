import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PaymentLedgerClient } from "./payment-ledger-client";

const mutate = vi.fn();
vi.mock("@/features/payment-ledger/queries", () => ({
  usePaymentLedgerEntries: () => ({
    isPending: false,
    isError: false,
    data: {
      content: [
        {
          id: 1,
          paymentId: 24,
          reservationId: 48,
          memberId: 1,
          entryType: "REFUND",
          amount: 55000,
          provider: "TOSS",
          orderId: "o",
          paymentKey: "k",
          method: "간편결제",
          cancellationType: "USER_REFUND",
          operationKey: "op",
          createdAt: "2026-10-02T04:30:44Z",
        },
        {
          id: 2,
          paymentId: 24,
          reservationId: 48,
          memberId: 1,
          entryType: "APPROVAL",
          amount: 55000,
          provider: "TOSS",
          orderId: "o",
          paymentKey: "k",
          method: "간편결제",
          cancellationType: null,
          operationKey: "op2",
          createdAt: "2026-10-02T04:28:46Z",
        },
      ],
      page: 0,
      size: 20,
      totalElements: 2,
      totalPages: 1,
      hasNext: false,
    },
  }),
  usePaymentReconciliation: () => ({
    mutate,
    isPending: false,
    isError: false,
    data: undefined,
    variables: undefined,
  }),
}));

describe("PaymentLedgerClient 표", () => {
  it("유형·금액을 한 칸에, 결제·예약과 수단·사유를 두 줄 셀로 보여 준다", () => {
    render(<PaymentLedgerClient />);
    expect(screen.getAllByRole("columnheader")).toHaveLength(4);
    expect(screen.getByText("−55,000원")).toBeInTheDocument();
    expect(screen.getByText("+55,000원")).toBeInTheDocument();
    expect(screen.getAllByText("결제 #24 · 예약 #48")).toHaveLength(2);
    expect(
      screen.getByText("TOSS · 간편결제 · 사용자 환불"),
    ).toBeInTheDocument();
    expect(screen.getByText("TOSS · 간편결제")).toBeInTheDocument();
  });

  it("대사 버튼은 해당 결제 ID로 PG 대사를 요청한다", () => {
    render(<PaymentLedgerClient />);
    fireEvent.click(screen.getAllByRole("button", { name: "대사" })[0]);
    expect(mutate).toHaveBeenCalledWith(24);
  });
});
