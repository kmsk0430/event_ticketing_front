import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { SeatSelectionProvider } from "@/providers/seat-selection-provider";
import { SeatMap } from "./seat-map";
import type { SeatResponse } from "../types";

const { mutateAsync, push } = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  push: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/events/1",
}));
vi.mock("@/features/reservations/queries", () => ({
  useHoldReservation: () => ({ mutateAsync, isPending: false }),
}));
vi.mock("@/stores/auth-store", () => ({ useAuthStore: () => "authenticated" }));

beforeEach(() => {
  vi.clearAllMocks();
});

it("toggles multiple seats, shows their sum and submits one reservation", async () => {
  const seats: SeatResponse[] = [1, 2].map((id) => ({
    id,
    scheduleId: 1,
    venueSeatId: id,
    section: "A",
    rowName: "1",
    seatNumber: String(id),
    x: id * 40,
    y: 50,
    price: id * 10000,
    seatType: "NORMAL",
    status: "AVAILABLE",
  }));
  mutateAsync.mockResolvedValue({
    id: 100,
    scheduleId: 1,
    scheduleSeatId: 1,
    scheduleSeatIds: [1, 2],
    holdExpiredAt: new Date(Date.now() + 300000).toISOString(),
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SeatSelectionProvider>
        <SeatMap scheduleId={1} seats={seats} />
      </SeatSelectionProvider>
    </QueryClientProvider>,
  );
  const first = screen.getByRole("button", { name: /A 1열 1번/ });
  const second = screen.getByRole("button", { name: /A 1열 2번/ });
  fireEvent.click(first);
  fireEvent.click(second);
  expect(screen.getByText("총 2석 · 30,000원")).toBeInTheDocument();
  fireEvent.click(first);
  expect(screen.getByText("총 1석 · 20,000원")).toBeInTheDocument();
  fireEvent.click(first);
  fireEvent.click(screen.getByRole("button", { name: "좌석 선점" }));
  await waitFor(() =>
    expect(mutateAsync).toHaveBeenCalledWith({
      scheduleId: 1,
      scheduleSeatIds: [1, 2],
    }),
  );
  await waitFor(() => expect(push).toHaveBeenCalledWith("/checkout/100"));
});

it("keeps a selected seat deselectable after it becomes unavailable", () => {
  const seats: SeatResponse[] = [1, 2].map((id) => ({
    id,
    scheduleId: 1,
    venueSeatId: id,
    section: "A",
    rowName: "1",
    seatNumber: String(id),
    x: id * 40,
    y: 50,
    price: 10000,
    seatType: "NORMAL",
    status: "AVAILABLE",
  }));
  const { rerender } = render(
    <QueryClientProvider client={new QueryClient()}>
      <SeatSelectionProvider>
        <SeatMap scheduleId={1} seats={seats} />
      </SeatSelectionProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /A 1열 1번/ }));
  fireEvent.click(screen.getByRole("button", { name: /A 1열 2번/ }));
  expect(screen.getByText("총 2석 · 20,000원")).toBeInTheDocument();

  // 새로고침 결과로 1번 좌석이 선점 중으로 바뀐 경우
  const refreshed = seats.map((seat) =>
    seat.id === 1 ? { ...seat, status: "HOLD" as const } : seat,
  );
  rerender(
    <QueryClientProvider client={new QueryClient()}>
      <SeatSelectionProvider>
        <SeatMap scheduleId={1} seats={refreshed} />
      </SeatSelectionProvider>
    </QueryClientProvider>,
  );
  expect(screen.getByRole("button", { name: "좌석 선점" })).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: /A 1열 1번/ }));
  expect(screen.getByText("총 1석 · 10,000원")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "좌석 선점" })).toBeEnabled();

  // 사용 불가 좌석은 새로 선택할 수 없다
  fireEvent.click(screen.getByRole("button", { name: /A 1열 1번/ }));
  expect(screen.getByText("총 1석 · 10,000원")).toBeInTheDocument();
});
