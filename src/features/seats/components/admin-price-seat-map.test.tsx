import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminPriceSeatMap, seatsInPriceRect } from "./admin-price-seat-map";
import type { SeatResponse } from "../types";
const seats: SeatResponse[] = [
  {
    id: 1,
    scheduleId: 13,
    x: 100,
    y: 100,
    section: "A",
    rowName: "1",
    seatNumber: "1",
    seatType: "NORMAL",
    price: 10000,
    status: "AVAILABLE",
  },
  {
    id: 2,
    scheduleId: 13,
    x: 136,
    y: 100,
    section: "A",
    rowName: "1",
    seatNumber: "2",
    seatType: "VIP",
    price: 20000,
    status: "HOLD",
  },
];
describe("관리자 가격 배치도", () => {
  it("전체 배치가 반응형 영역에 맞고 확대 후 전체 보기로 복원한다", () => {
    render(
      <AdminPriceSeatMap
        seats={seats}
        selectedSeatIds={[]}
        section="A"
        onRangeSelect={vi.fn()}
        onClear={vi.fn()}
        onSelect={vi.fn()}
      />,
    );
    const map = screen.getByRole("img", { name: "관리자 좌석 가격 배치도" });
    expect(map).toHaveClass("w-full");
    expect(map.getAttribute("class")).not.toContain("min-w");
    expect(screen.getByText("A · 1열")).toBeInTheDocument();
    expect(screen.getByText(/VIP · 판매 가능/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "확대" }));
    expect(screen.getByText("150%")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "전체 보기" }));
    expect(screen.getByText("100%")).toBeInTheDocument();
  });
  it("판매 가능한 좌석만 클릭 또는 키보드로 선택한다", () => {
    const onSelect = vi.fn();
    render(
      <AdminPriceSeatMap
        seats={seats}
        selectedSeatIds={[1]}
        section="A"
        onRangeSelect={vi.fn()}
        onClear={vi.fn()}
        onSelect={onSelect}
      />,
    );
    const available = screen.getByRole("button", { name: /A 1열 1번/ });
    const held = screen.getByRole("button", { name: /A 1열 2번/ });
    expect(available).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(held);
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(available);
    fireEvent.keyDown(available, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onSelect).toHaveBeenLastCalledWith(seats[0], false);
  });
  it("범위 판정은 양방향 드래그와 좌석 크기를 반영하고 선점 좌석을 제외한다", () => {
    expect(
      seatsInPriceRect(seats, { x1: 200, y1: 150, x2: 110, y2: 110 }).map(
        (s) => s.id,
      ),
    ).toEqual([1]);
    expect(seatsInPriceRect(seats, { x1: 0, y1: 0, x2: 50, y2: 50 })).toEqual(
      [],
    );
  });
  it("추가 선택 키와 이동 모드를 구분한다", () => {
    const onSelect = vi.fn();
    render(
      <AdminPriceSeatMap
        seats={seats}
        selectedSeatIds={[]}
        section="A"
        onSelect={onSelect}
        onRangeSelect={vi.fn()}
        onClear={vi.fn()}
      />,
    );
    const seat = screen.getByRole("button", { name: /A 1열 1번/ });
    fireEvent.click(seat, { shiftKey: true });
    expect(onSelect).toHaveBeenLastCalledWith(seats[0], true);
    fireEvent.click(screen.getByRole("button", { name: "이동 모드" }));
    fireEvent.click(seat);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
