import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminCatalogClient } from "./admin-catalog-client";

const mocks = vi.hoisted(() => ({
  seats: vi.fn(),
  schedules: vi.fn(),
  updateVenue: vi.fn(),
}));
vi.mock("@/features/admin-catalog/api", () => ({
  updateVenue: mocks.updateVenue,
}));
vi.mock("@/features/admin-catalog/queries", () => ({
  useAdminVenues: () => ({
    data: [
      { id: 2, name: "나 공연장", address: "서울", active: true },
      { id: 1, name: "가 공연장", address: "부산", active: true },
      { id: 3, name: "폐쇄 공연장", address: null, active: false },
    ],
    isPending: false,
    error: null,
  }),
  useAdminEvents: () => ({
    data: [
      { id: 10, venueId: 2, title: "봄 공연", active: true },
      { id: 11, venueId: 1, title: "지난 공연", active: false },
    ],
    isPending: false,
    error: null,
  }),
  useAdminVenueSeats: mocks.seats,
  useAdminSchedules: mocks.schedules,
  useCatalogMutation: (fn: (body: unknown) => unknown) => ({
    mutate: fn,
    isPending: false,
    error: null,
    isSuccess: false,
  }),
}));

function row(table: string, name: string) {
  return within(screen.getByRole("table", { name: table })).getByRole("row", {
    name: new RegExp(`^${name}`),
  });
}

describe("상품 관리 목록", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.seats.mockImplementation((id: number | null) => ({
      data: id === null ? undefined : [],
      isPending: false,
      error: null,
    }));
    mocks.schedules.mockImplementation((id: number | null) => ({
      data:
        id === null
          ? undefined
          : [
              {
                id: 100,
                eventId: id,
                startsAt: "2026-10-10T19:00:00",
                endsAt: "2026-10-10T21:00:00",
                active: true,
              },
            ],
      isPending: false,
      error: null,
    }));
  });

  it("처음에는 활성 목록만 이름순으로 표시하고 폼과 상세 조회를 열지 않는다", () => {
    render(<AdminCatalogClient />);
    expect(screen.queryByText("폐쇄 공연장")).not.toBeInTheDocument();
    expect(screen.queryByText("지난 공연")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: "이름" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: "제목" }),
    ).not.toBeInTheDocument();
    const rows = within(
      screen.getByRole("table", { name: "공연장 목록" }),
    ).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("가 공연장");
    expect(rows[2]).toHaveTextContent("나 공연장");
    expect(mocks.seats.mock.calls.every(([id]) => id === null)).toBe(true);
    expect(mocks.schedules).toHaveBeenCalledWith(null);
    expect(row("이벤트 목록", "봄 공연")).toHaveTextContent("나 공연장");
  });

  it("검색과 활성 필터로 비활성 기록을 찾을 수 있다", () => {
    render(<AdminCatalogClient />);
    fireEvent.click(
      screen.getByRole("checkbox", { name: /공연장 활성만 보기/ }),
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "공연장 검색" }), {
      target: { value: "  폐쇄  " },
    });
    expect(screen.getByText("폐쇄 공연장")).toBeInTheDocument();
    expect(screen.queryByText("가 공연장")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox", { name: "공연장 검색" }), {
      target: { value: "없는 이름" },
    });
    expect(
      screen.getByText(/조건에 맞는 공연장이 없습니다/),
    ).toBeInTheDocument();
  });

  it("등록은 버튼으로 펼치고 수정 폼은 선택한 한 항목만 연다", () => {
    render(<AdminCatalogClient />);
    fireEvent.click(screen.getByRole("button", { name: "+ 공연장 등록" }));
    expect(screen.getByRole("textbox", { name: "이름" })).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "공연장 등록 폼 닫기" }),
    );
    fireEvent.click(
      within(row("공연장 목록", "가 공연장")).getByRole("button", {
        name: "수정",
      }),
    );
    const name = screen.getByRole("textbox", { name: "이름" });
    fireEvent.change(name, { target: { value: "수정한 공연장" } });
    fireEvent.submit(name.closest("form")!);
    expect(mocks.updateVenue).toHaveBeenCalledWith(1, {
      name: "수정한 공연장",
      address: "부산",
    });
    fireEvent.click(
      within(row("이벤트 목록", "봄 공연")).getByRole("button", {
        name: "수정",
      }),
    );
    expect(
      screen.queryByRole("textbox", { name: "이름" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "제목" })).toHaveValue(
      "봄 공연",
    );
  });

  it("좌석과 회차는 해당 행에서 펼치며 이벤트 공연장 기준으로 조회한다", () => {
    render(<AdminCatalogClient />);
    fireEvent.click(
      within(row("공연장 목록", "가 공연장")).getByRole("button", {
        name: "좌석 보기",
      }),
    );
    expect(
      screen.getByRole("link", { name: "배치 편집기 열기" }),
    ).toHaveAttribute("href", "/admin/venues/1/layout");
    fireEvent.click(
      within(row("이벤트 목록", "봄 공연")).getByRole("button", {
        name: "회차 관리",
      }),
    );
    expect(mocks.schedules).toHaveBeenLastCalledWith(10);
    expect(mocks.seats).toHaveBeenLastCalledWith(2);
    expect(screen.getByRole("link", { name: /가격 관리/ })).toHaveAttribute(
      "href",
      "/admin/schedules/100/seats",
    );
    expect(screen.queryByLabelText("시작 시각")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "회차 관리 닫기" }));
    expect(
      screen.queryByRole("link", { name: /가격 관리/ }),
    ).not.toBeInTheDocument();
  });

  it("회차 조회 실패를 빈 목록으로 숨기지 않는다", () => {
    mocks.schedules.mockReturnValue({
      data: undefined,
      isPending: false,
      error: new Error("조회 실패"),
    });
    render(<AdminCatalogClient />);
    fireEvent.click(
      within(row("이벤트 목록", "봄 공연")).getByRole("button", {
        name: "회차 관리",
      }),
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(
      screen.queryByText("등록된 회차가 없습니다."),
    ).not.toBeInTheDocument();
  });
  it("영역 안의 닫기 버튼으로 등록·수정·좌석을 닫는다", () => {
    render(<AdminCatalogClient />);
    fireEvent.click(screen.getByRole("button", { name: "+ 공연장 등록" }));
    fireEvent.click(
      screen.getByRole("button", { name: "공연장 등록 폼 닫기" }),
    );
    expect(
      screen.queryByRole("textbox", { name: "이름" }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      within(row("공연장 목록", "가 공연장")).getByRole("button", {
        name: "수정",
      }),
    );
    fireEvent.click(
      within(row("공연장 목록", "가 공연장")).getByRole("button", {
        name: "좌석 보기",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "공연장 수정 닫기" }));
    expect(
      screen.queryByRole("textbox", { name: "이름" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "배치 편집기 열기" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "좌석 요약 닫기" }));
    expect(
      screen.queryByRole("link", { name: "배치 편집기 열기" }),
    ).not.toBeInTheDocument();
  });
  it("회차 수정 닫기는 회차 목록을 유지하고 회차 전체 닫기는 편집도 닫는다", () => {
    render(<AdminCatalogClient />);
    fireEvent.click(
      within(row("이벤트 목록", "봄 공연")).getByRole("button", {
        name: "회차 관리",
      }),
    );
    const schedule = screen
      .getByRole("link", { name: /가격 관리/ })
      .closest("li")!;
    fireEvent.click(within(schedule).getByRole("button", { name: "수정" }));
    fireEvent.click(screen.getByRole("button", { name: "회차 수정 닫기" }));
    expect(screen.queryByLabelText("시작")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /가격 관리/ })).toBeInTheDocument();
    fireEvent.click(within(schedule).getByRole("button", { name: "수정" }));
    fireEvent.click(screen.getByRole("button", { name: "회차 관리 닫기" }));
    fireEvent.click(
      within(row("이벤트 목록", "봄 공연")).getByRole("button", {
        name: "회차 관리",
      }),
    );
    expect(screen.queryByLabelText("시작")).not.toBeInTheDocument();
  });
  it("펼침 버튼은 같은 이름으로 열고 닫으며 내부 닫기도 유지한다", () => {
    render(<AdminCatalogClient />);
    const registration = screen.getByRole("button", { name: "+ 공연장 등록" });
    fireEvent.click(registration);
    expect(screen.getByRole("textbox", { name: "이름" })).toBeInTheDocument();
    fireEvent.click(registration);
    expect(
      screen.queryByRole("textbox", { name: "이름" }),
    ).not.toBeInTheDocument();
    const venueRow = row("공연장 목록", "가 공연장");
    const edit = within(venueRow).getByRole("button", { name: "수정" });
    fireEvent.click(edit);
    expect(edit).toHaveTextContent(/^수정$/);
    expect(edit).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(edit);
    expect(edit).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("textbox", { name: "이름" }),
    ).not.toBeInTheDocument();
    const seats = within(venueRow).getByRole("button", { name: "좌석 보기" });
    fireEvent.click(seats);
    fireEvent.click(seats);
    expect(
      screen.queryByRole("link", { name: "배치 편집기 열기" }),
    ).not.toBeInTheDocument();
    const schedules = within(row("이벤트 목록", "봄 공연")).getByRole(
      "button",
      { name: "회차 관리" },
    );
    fireEvent.click(schedules);
    fireEvent.click(schedules);
    expect(
      screen.queryByRole("link", { name: /가격 관리/ }),
    ).not.toBeInTheDocument();
  });
});
