import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EventCard } from "./event-card";

describe("EventCard", () => {
  it("판매 중 회차가 있으면 다음 회차 시각을, 없으면 판매 마감 배지를 보여 준다", () => {
    const { rerender } = render(
      <EventCard
        event={{
          id: 1,
          venueId: 2,
          title: "봄 콘서트",
          nextStartsAt: "2026-12-01T18:30:00",
        }}
      />,
    );
    expect(screen.getByText(/다음 회차 12월 1일/)).toBeInTheDocument();
    expect(screen.queryByText("판매 마감")).not.toBeInTheDocument();

    rerender(
      <EventCard
        event={{ id: 1, venueId: 2, title: "봄 콘서트", nextStartsAt: null }}
      />,
    );
    expect(screen.getByText("판매 마감")).toBeInTheDocument();
    expect(screen.getByText("판매 중인 회차가 없습니다")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "봄 콘서트 (판매 마감)" }),
    ).toHaveAttribute("href", "/events/1");
  });
});
