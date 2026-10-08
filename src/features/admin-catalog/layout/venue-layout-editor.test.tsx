import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminVenueSeat } from "../types";
import { VenueLayoutEditor } from "./venue-layout-editor";

const api = vi.hoisted(() => ({
  createVenueSeatsBatch: vi.fn(),
  updateVenueSeatsBatch: vi.fn(),
  deleteVenueSeatsBatch: vi.fn(),
}));
vi.mock("../api", () => api);

const seats: AdminVenueSeat[] = [
  {
    id: 1,
    venueId: 9,
    section: "A",
    rowName: "1",
    seatNumber: "1",
    x: 60,
    y: 80,
    seatType: "NORMAL",
    active: true,
  },
  {
    id: 2,
    venueId: 9,
    section: "A",
    rowName: "1",
    seatNumber: "2",
    x: 96,
    y: 80,
    seatType: "NORMAL",
    active: true,
  },
];

function renderEditor() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <VenueLayoutEditor venueId={9} seats={seats} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  api.createVenueSeatsBatch.mockResolvedValue([]);
  api.updateVenueSeatsBatch.mockResolvedValue([]);
  api.deleteVenueSeatsBatch.mockResolvedValue(1);
});

describe("VenueLayoutEditor", () => {
  it("좌석을 클릭해 고르고 등급을 바꾸면 수정 1건이 생기고 저장 시 배치 수정 API로 간다", async () => {
    renderEditor();
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();

    fireEvent.pointerDown(screen.getByRole("button", { name: /A 1열 1번/ }));
    fireEvent.pointerUp(screen.getByRole("application"));
    expect(screen.getByText("선택한 좌석 1석")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("선택 좌석 등급"), {
      target: { value: "VIP" },
    });
    expect(screen.getByText("생성 0 · 수정 1 · 삭제 0")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() =>
      expect(api.updateVenueSeatsBatch).toHaveBeenCalledTimes(1),
    );
    expect(api.updateVenueSeatsBatch).toHaveBeenCalledWith(9, [
      {
        seatId: 1,
        section: "A",
        rowName: "1",
        seatNumber: "1",
        x: 60,
        y: 80,
        seatType: "VIP",
        active: null,
      },
    ]);
    expect(api.createVenueSeatsBatch).not.toHaveBeenCalled();
  });

  it("그리드 템플릿을 맨 아래에 추가하면 초안이 생기고 저장 시 배치 생성 API로 간다", async () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText("구역"), { target: { value: "B" } });
    fireEvent.change(screen.getByLabelText("열 수"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("열당 좌석"), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: "맨 아래에 추가" }));

    expect(screen.getByText("생성 6 · 수정 0 · 삭제 0")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /· 초안$/ })).toHaveLength(6);

    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() =>
      expect(api.createVenueSeatsBatch).toHaveBeenCalledTimes(1),
    );
    const [venueId, created] = api.createVenueSeatsBatch.mock.calls[0];
    expect(venueId).toBe(9);
    expect(created).toHaveLength(6);
    // 기존 좌석(y=80) 아래 두 칸 띄운 자리에 놓인다
    expect(created[0]).toMatchObject({
      section: "B",
      rowName: "1",
      seatNumber: "1",
      x: 60,
      y: 80 + 64,
    });
  });

  it("구역·열·번호가 겹치는 초안은 저장을 막고 강조한다", () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText("구역"), { target: { value: "A" } });
    fireEvent.change(screen.getByLabelText("열 수"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("열당 좌석"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "맨 아래에 추가" }));

    expect(
      screen.getByText(/구역·열·번호가 겹치는 좌석 4석/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("선택 좌석 삭제는 배치에서 빼고 저장 시 삭제 API를 먼저 호출한다", async () => {
    renderEditor();
    fireEvent.pointerDown(screen.getByRole("button", { name: /A 1열 2번/ }));
    fireEvent.pointerUp(screen.getByRole("application"));
    fireEvent.click(screen.getByRole("button", { name: "선택 좌석 삭제" }));
    expect(
      screen.queryByRole("button", { name: /A 1열 2번/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("생성 0 · 수정 0 · 삭제 1")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() =>
      expect(api.deleteVenueSeatsBatch).toHaveBeenCalledWith(9, [2]),
    );
    expect(api.updateVenueSeatsBatch).not.toHaveBeenCalled();
    expect(api.createVenueSeatsBatch).not.toHaveBeenCalled();
  });
});
