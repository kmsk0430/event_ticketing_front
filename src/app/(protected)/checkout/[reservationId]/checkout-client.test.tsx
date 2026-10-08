import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render as rtlRender, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/shared/api/api-client";
import { CheckoutClient } from "./checkout-client";

const { mutation, reservationState, cancelState } = vi.hoisted(() => ({
  mutation: { error: null as unknown, isPending: false, mutateAsync: vi.fn() },
  reservationState: {
    data: {
      status: "HOLD",
      holdExpiredAt: new Date(Date.now() + 185_000).toISOString(),
    } as { status: string; holdExpiredAt?: string } | undefined,
  },
  cancelState: {
    mutate: vi.fn(),
    isPending: false,
    isSuccess: false,
    isError: false,
    error: null as unknown,
  },
}));
vi.mock("@/features/reservations/queries", () => ({
  useReservation: () => ({ data: reservationState.data, isPending: false }),
  useCancelReservation: () => cancelState,
}));
vi.mock("@/features/payments/queries", () => ({
  useReadyTossPayment: () => mutation,
}));
vi.mock("@tosspayments/tosspayments-sdk", () => ({
  ANONYMOUS: "anonymous",
  loadTossPayments: vi.fn(),
}));

function render(ui: React.ReactElement) {
  return rtlRender(
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>,
  );
}

beforeEach(() => {
  mutation.error = null;
  reservationState.data = {
    status: "HOLD",
    holdExpiredAt: new Date(Date.now() + 185_000).toISOString(),
  };
  cancelState.isSuccess = false;
  cancelState.mutate.mockClear();
});

it("선점 만료 코드가 오면 재선택 링크를 제공하고 결제 준비 재시도를 막는다", () => {
  mutation.error = new ApiError(
    "좌석 선점 시간이 지났습니다. 좌석을 다시 선택해 주세요.",
    409,
    "RESERVATION_HOLD_EXPIRED",
  );
  render(<CheckoutClient reservationId={1} />);
  expect(
    screen.getByRole("link", { name: "좌석 다시 선택하기" }),
  ).toHaveAttribute("href", "/events");
  expect(screen.getByRole("button", { name: "결제 준비" })).toBeDisabled();
  expect(screen.getByText(/좌석 선점 시간이 지났습니다/)).toBeInTheDocument();
});

it("알 수 없는 409 오류에는 기본 안내를 보여 주고 만료로 단정하지 않는다", () => {
  mutation.error = new ApiError("Unknown error", 409, "NEW_CODE");
  render(<CheckoutClient reservationId={1} />);
  expect(
    screen.queryByRole("link", { name: "좌석 다시 선택하기" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "결제 준비" })).toBeEnabled();
  expect(
    screen.getByText(/현재 상태에서는 처리할 수 없는 요청/),
  ).toBeInTheDocument();
});

it("HOLD 예약이면 선점 취소를 확인 단계 뒤에 요청하고, 취소되면 결제 준비를 막는다", () => {
  const { rerender } = render(<CheckoutClient reservationId={5} />);
  fireEvent.click(screen.getByRole("button", { name: "선점 취소" }));
  expect(cancelState.mutate).not.toHaveBeenCalled();
  expect(
    screen.getByRole("group", { name: "선점 취소 확인" }),
  ).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "선점 취소 확정" }));
  expect(cancelState.mutate).toHaveBeenCalledWith(5);

  cancelState.isSuccess = true;
  rerender(
    <QueryClientProvider client={new QueryClient()}>
      <CheckoutClient reservationId={5} />
    </QueryClientProvider>,
  );
  expect(screen.getByText(/선점을 취소했습니다/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "결제 준비" })).toBeDisabled();
  expect(
    screen.queryByRole("button", { name: "선점 취소" }),
  ).not.toBeInTheDocument();
});

it("예약이 HOLD가 아니면 선점 취소 버튼을 보여 주지 않는다", () => {
  reservationState.data = { status: "PAYMENT_PENDING" };
  render(<CheckoutClient reservationId={5} />);
  expect(
    screen.queryByRole("button", { name: "선점 취소" }),
  ).not.toBeInTheDocument();
});

it("HOLD 예약이면 선점 남은 시간과 연장 안내를 보여 준다", () => {
  render(<CheckoutClient reservationId={5} />);
  expect(
    screen.getByText(
      /선점 남은 시간 3:0\d · 첫 결제 준비에서 5분이 한 번 추가됩니다/,
    ),
  ).toBeInTheDocument();
});

it("만료 시각이 지나면 재선택 안내로 바뀐다", () => {
  reservationState.data = {
    status: "HOLD",
    holdExpiredAt: new Date(Date.now() - 1_000).toISOString(),
  };
  render(<CheckoutClient reservationId={5} />);
  expect(
    screen.getByText(/선점 시간이 지났습니다. 좌석을 다시 선택해 주세요./),
  ).toBeInTheDocument();
});

it("판매 마감(공연 시작) 코드도 재선택 링크를 제공하고 결제 준비 재시도를 막는다", () => {
  mutation.error = new ApiError(
    "판매가 마감된 회차입니다. 공연 시작 후에는 예매할 수 없습니다.",
    409,
    "EVENT_SCHEDULE_CLOSED",
  );
  render(<CheckoutClient reservationId={1} />);
  expect(
    screen.getByRole("link", { name: "좌석 다시 선택하기" }),
  ).toHaveAttribute("href", "/events");
  expect(screen.getByRole("button", { name: "결제 준비" })).toBeDisabled();
  expect(screen.getByText(/판매가 마감된 회차입니다/)).toBeInTheDocument();
});
