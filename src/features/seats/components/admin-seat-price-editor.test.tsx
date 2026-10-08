import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminSeatPriceEditor } from "./admin-seat-price-editor";
import type { SeatResponse } from "../types";
const mocks = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock("../queries", () => ({
  useUpdateSelectedSeatPrices: () => ({
    mutateAsync: mocks.update,
    isPending: false,
  }),
  useUpdateSectionPrice: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
const seats: SeatResponse[] = [1, 2, 3].map((id) => ({
  id,
  scheduleId: 13,
  x: id * 36,
  y: 100,
  section: "A",
  rowName: "1",
  seatNumber: String(id),
  seatType: "NORMAL",
  price: 10000,
  status: id === 3 ? "HOLD" : "AVAILABLE",
}));
describe("선택 좌석 가격 폼", () => {
  it("구역 전체 선택에서 선점 좌석을 제외하고 여러 좌석에 가격을 적용한다", async () => {
    mocks.update.mockResolvedValue({ updatedIds: [1, 2], failures: [] });
    render(<AdminSeatPriceEditor scheduleId={13} seats={seats} />);
    fireEvent.click(screen.getByRole("button", { name: "A 구역 선택" }));
    expect(screen.getByRole("button", { name: /A 1열 3번/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    fireEvent.change(document.getElementById("seat-price")!, {
      target: { value: "25000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "선택 2석 가격 변경" }));
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({
        seatIds: [1, 2],
        price: 25000,
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "2석의 가격을 변경했습니다.",
    );
  });
  it("추가 클릭으로 다중 선택하고 일부 실패한 좌석은 선택을 유지한다", async () => {
    mocks.update.mockResolvedValue({
      updatedIds: [1],
      failures: [{ seatId: 2, error: new Error("failed") }],
    });
    render(<AdminSeatPriceEditor scheduleId={13} seats={seats} />);
    fireEvent.click(screen.getByRole("button", { name: /A 1열 1번/ }));
    fireEvent.click(screen.getByRole("button", { name: /A 1열 2번/ }), {
      ctrlKey: true,
    });
    fireEvent.change(document.getElementById("seat-price")!, {
      target: { value: "30000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "선택 2석 가격 변경" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "1석은 변경하지 못했습니다.",
    );
    expect(screen.getByRole("button", { name: /A 1열 2번/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: /A 1열 1번/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});
