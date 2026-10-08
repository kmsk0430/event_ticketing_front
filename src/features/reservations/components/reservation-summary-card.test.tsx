import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReservationSummary } from "../types";
import { ReservationSummaryCard } from "./reservation-summary-card";

const base: ReservationSummary = {
  id: 10,
  status: "HOLD",
  holdExpiredAt: new Date(Date.now() + 125_000).toISOString(),
  scheduleId: 1,
  scheduleStartsAt: null,
  eventTitle: "테스트 공연",
  scheduleSeatId: 1,
  scheduleSeatIds: [1],
  section: "A",
  rowName: "1",
  seatNumber: "1",
  seatType: "NORMAL",
  seatLabels: ["A 1열 1번"],
};

function renderCard(reservation: ReservationSummary, onCancel = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ul>
        <ReservationSummaryCard
          reservation={reservation}
          onCancel={onCancel}
          isCancelling={false}
        />
      </ul>
    </QueryClientProvider>,
  );
  return onCancel;
}

describe("ReservationSummaryCard 선점 카드", () => {
  it("선점 중이면 남은 시간을 보여 준다", () => {
    renderCard(base);
    expect(screen.getByText(/남은 시간 2:0\d/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "결제 계속" })).toHaveAttribute(
      "href",
      "/checkout/10",
    );
  });

  it("만료 시각이 지나면 만료 문구를 보여 주고 결제 계속을 숨긴다", () => {
    renderCard({
      ...base,
      holdExpiredAt: new Date(Date.now() - 1_000).toISOString(),
    });
    expect(screen.getByText(/선점 시간이 지났습니다/)).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "결제 계속" }),
    ).not.toBeInTheDocument();
  });

  it("취소는 확인 단계를 거쳐야 요청된다", () => {
    const onCancel = renderCard(base);
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(onCancel).not.toHaveBeenCalled();
    expect(
      screen.getByRole("group", { name: "선점 취소 확인" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "돌아가기" }));
    expect(
      screen.queryByRole("group", { name: "선점 취소 확인" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    fireEvent.click(screen.getByRole("button", { name: "선점 취소 확정" }));
    expect(onCancel).toHaveBeenCalledWith(10);
  });

  it("선점 중이 아니면 남은 시간과 취소 버튼이 없다", () => {
    renderCard({ ...base, status: "RESERVED" });
    expect(screen.queryByText(/남은 시간/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "취소" }),
    ).not.toBeInTheDocument();
  });
});
