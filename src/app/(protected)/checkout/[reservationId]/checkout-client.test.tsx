import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/shared/api/api-client";
import { CheckoutClient } from "./checkout-client";

const { mutation } = vi.hoisted(() => ({
  mutation: { error: null as unknown, isPending: false, mutateAsync: vi.fn() },
}));
vi.mock("@/features/payments/queries", () => ({
  useReadyTossPayment: () => mutation,
}));
vi.mock("@tosspayments/tosspayments-sdk", () => ({
  ANONYMOUS: "anonymous",
  loadTossPayments: vi.fn(),
}));

beforeEach(() => {
  mutation.error = null;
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
