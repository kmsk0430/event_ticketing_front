import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminDashboardClient } from "./admin-dashboard-client";

vi.mock("next/navigation", () => ({ usePathname: () => "/admin" }));

function ok<T>(data: T) {
  return {
    data,
    isPending: false,
    isError: false,
    isSuccess: true,
    error: null,
  };
}
const page = <T,>(content: T[], totalElements = content.length) => ({
  content,
  page: 0,
  size: 5,
  totalElements,
  totalPages: 1,
  hasNext: false,
});

vi.mock("@/features/sales/queries", () => ({
  useSalesSummary: () =>
    ok({
      netSales: 155000,
      approvalAmount: 255000,
      refundAmount: 100000,
      approvalCount: 3,
      refundCount: 1,
      breakdowns: [],
    }),
}));
vi.mock("@/features/payment-recovery/queries", () => ({
  useManualReviews: () =>
    ok(
      page([
        {
          paymentId: 7,
          memberId: 1,
          reservationId: 70,
          orderId: "reservation-70-x",
          paymentKey: null,
          amount: 55000,
          status: "CANCEL_FAILED",
          provider: "TOSS",
        },
      ]),
    ),
  useUnresolvedPaymentFailures: () => ok(page([], 2)),
}));
vi.mock("@/features/payment-ledger/queries", () => ({
  usePaymentLedgerEntries: () =>
    ok(
      page([
        {
          id: 1,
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
          operationKey: "op",
          createdAt: "2026-10-02T04:28:46Z",
        },
      ]),
    ),
}));
vi.mock("@/features/admin-catalog/queries", () => ({
  useAdminEvents: () =>
    ok([
      { id: 1, venueId: 1, title: "a", active: true },
      { id: 2, venueId: 1, title: "b", active: false },
    ]),
  useAdminVenues: () => ok([{ id: 1, name: "v", address: null, active: true }]),
}));

describe("AdminDashboardClient", () => {
  it("요약 타일에 이번 달 순매출·검토 대기·실패·상품 수를 보여 준다", () => {
    render(<AdminDashboardClient />);
    expect(screen.getByText("155,000원")).toBeInTheDocument();
    expect(screen.getByText("승인 3건 · 환불 1건")).toBeInTheDocument();
    expect(screen.getByText("1건")).toBeInTheDocument();
    expect(screen.getByText("2건")).toBeInTheDocument();
    expect(screen.getByText("이벤트 1")).toBeInTheDocument();
    expect(screen.getByText("활성 공연장 1곳")).toBeInTheDocument();
    expect(screen.getByText("확인 필요 3건")).toBeInTheDocument();
  });

  it("수동 검토 대기 결제와 최근 원장을 나열하고 관리 메뉴 링크를 보여 준다", () => {
    render(<AdminDashboardClient />);
    expect(screen.getByText("결제 #7 · 예약 #70")).toBeInTheDocument();
    expect(screen.getByText("CANCEL_FAILED")).toBeInTheDocument();
    expect(screen.getByText("결제 #24 · 예약 #48")).toBeInTheDocument();
    expect(screen.getByText("+55,000원")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /상품 관리/ })).toHaveAttribute(
      "href",
      "/admin/catalog",
    );
    expect(screen.getByRole("link", { name: /매출 대시보드/ })).toHaveAttribute(
      "href",
      "/admin/sales",
    );
  });
});
