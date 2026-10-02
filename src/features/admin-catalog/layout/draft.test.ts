import { describe, expect, it } from "vitest";
import { MIN_SEAT_Y } from "@/features/seats/seat-map-geometry";
import type { AdminVenueSeat } from "../types";
import {
  buildSaveRequests,
  findDuplicatePositions,
  findOverlaps,
  fromServerSeats,
  moveSeats,
  patchSeats,
  removeOrDeactivate,
  seatsInRect,
  snapDelta,
  snapPoint,
  summarize,
  toDraftSeats,
} from "./draft";

const server: AdminVenueSeat[] = [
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

describe("draft", () => {
  it("스냅은 그리드 간격에 맞추고 무대 위로는 올라가지 않는다", () => {
    expect(snapPoint({ x: 70, y: 20 })).toEqual({ x: 60, y: MIN_SEAT_Y });
    expect(snapPoint({ x: 100, y: 100 })).toEqual({ x: 96, y: 112 });
    expect(snapDelta({ x: 50, y: -10 })).toEqual({ x: 36, y: 0 });
  });

  it("사각형 안의 좌석을 고른다(좌석 크기 포함)", () => {
    const seats = fromServerSeats(server);
    expect(
      seatsInRect(seats, { x1: 90, y1: 70, x2: 200, y2: 120 }).map((s) => s.id),
    ).toEqual([2]);
    expect(
      seatsInRect(seats, { x1: 200, y1: 70, x2: 50, y2: 120 }),
    ).toHaveLength(2);
  });

  it("이동·등급 변경·제거/비활성화는 서버 좌석과 초안 좌석을 구분해 다룬다", () => {
    const seats = [
      ...fromServerSeats(server),
      ...toDraftSeats([
        {
          section: "B",
          rowName: "1",
          seatNumber: "1",
          x: 60,
          y: 200,
          seatType: "NORMAL",
        },
      ]),
    ];
    const draftKey = seats[2].key;
    const moved = moveSeats(seats, new Set(["s1", draftKey]), {
      x: -100,
      y: -100,
    });
    // 음수·무대 침범을 막아 이동량이 깎인다
    expect(
      Math.min(
        ...moved
          .filter((s) => ["s1", draftKey].includes(s.key))
          .map((s) => s.x),
      ),
    ).toBe(0);
    expect(
      Math.min(
        ...moved
          .filter((s) => ["s1", draftKey].includes(s.key))
          .map((s) => s.y),
      ),
    ).toBe(MIN_SEAT_Y);
    expect(moved.find((s) => s.key === "s2")).toMatchObject({ x: 96, y: 80 });

    const typed = patchSeats(seats, new Set(["s2"]), { seatType: "VIP" });
    expect(typed.find((s) => s.key === "s2")?.seatType).toBe("VIP");

    const removed = removeOrDeactivate(seats, new Set(["s1", draftKey]));
    expect(removed).toHaveLength(2);
    expect(removed.find((s) => s.key === "s1")?.active).toBe(false);
  });

  it("중복 위치와 겹치는 좌표를 찾는다", () => {
    const seats = [
      ...fromServerSeats(server),
      ...toDraftSeats([
        {
          section: "A",
          rowName: "1",
          seatNumber: "2",
          x: 100,
          y: 85,
          seatType: "NORMAL",
        },
      ]),
    ];
    expect(findDuplicatePositions(seats)).toEqual(
      new Set(["s2", seats[2].key]),
    );
    expect(findOverlaps(seats)).toEqual(new Set(["s2", seats[2].key]));
  });

  it("저장 요청은 초안을 생성으로, 바뀐 서버 좌석만 수정으로 만든다", () => {
    let seats = [
      ...fromServerSeats(server),
      ...toDraftSeats([
        {
          section: "B",
          rowName: "1",
          seatNumber: "1",
          x: 60,
          y: 200,
          seatType: "VIP",
        },
      ]),
    ];
    seats = moveSeats(seats, new Set(["s2"]), { x: 36, y: 0 });
    seats = removeOrDeactivate(seats, new Set(["s1"]));
    const { creates, updates } = buildSaveRequests(server, seats);
    expect(creates).toEqual([
      {
        section: "B",
        rowName: "1",
        seatNumber: "1",
        x: 60,
        y: 200,
        seatType: "VIP",
      },
    ]);
    expect(updates).toEqual([
      {
        seatId: 1,
        section: "A",
        rowName: "1",
        seatNumber: "1",
        x: 60,
        y: 80,
        seatType: "NORMAL",
        active: false,
      },
      {
        seatId: 2,
        section: "A",
        rowName: "1",
        seatNumber: "2",
        x: 132,
        y: 80,
        seatType: "NORMAL",
        active: null,
      },
    ]);
    expect(buildSaveRequests(server, fromServerSeats(server))).toEqual({
      creates: [],
      updates: [],
    });
  });

  it("구역별 집계", () => {
    const seats = [
      ...fromServerSeats(server),
      ...toDraftSeats([
        {
          section: "B",
          rowName: "1",
          seatNumber: "1",
          x: 60,
          y: 200,
          seatType: "VIP",
        },
      ]),
    ];
    expect(summarize(removeOrDeactivate(seats, new Set(["s1"])))).toEqual([
      { section: "A", total: 2, active: 1, vip: 0 },
      { section: "B", total: 1, active: 1, vip: 1 },
    ]);
  });
});
