import { describe, expect, it } from "vitest";
import {
  MIN_SEAT_Y,
  SEAT_HEIGHT,
  SEAT_WIDTH,
} from "@/features/seats/seat-map-geometry";
import {
  GRID,
  generateArc,
  generateBlocks,
  generateGrid,
  rowLabel,
} from "./generators";

function positions(
  seats: { section: string; rowName: string; seatNumber: string }[],
) {
  return seats.map((s) => `${s.section}/${s.rowName}/${s.seatNumber}`);
}
function noOverlap(seats: { x: number; y: number }[]) {
  for (let i = 0; i < seats.length; i++)
    for (let j = i + 1; j < seats.length; j++) {
      const a = seats[i],
        b = seats[j];
      // 실제 좌석 박스(28×24)가 겹치는지 본다
      if (Math.abs(a.x - b.x) < SEAT_WIDTH && Math.abs(a.y - b.y) < SEAT_HEIGHT)
        return false;
    }
  return true;
}

describe("rowLabel", () => {
  it("숫자와 알파벳 열 이름을 만든다", () => {
    expect(rowLabel(0, "number")).toBe("1");
    expect(rowLabel(0, "alpha")).toBe("A");
    expect(rowLabel(25, "alpha")).toBe("Z");
    expect(rowLabel(26, "alpha")).toBe("AA");
  });
});

describe("generateGrid", () => {
  it("열 × 좌석 수만큼 만들고 통로마다 가로 간격을 한 칸 비운다", () => {
    const seats = generateGrid({
      section: "A",
      rows: 2,
      seatsPerRow: 6,
      aisleEvery: 3,
      vipRows: 1,
      startNumber: 11,
    });
    expect(seats).toHaveLength(12);
    expect(new Set(positions(seats)).size).toBe(12);
    expect(seats[0]).toMatchObject({
      rowName: "1",
      seatNumber: "11",
      x: GRID.originX,
      y: GRID.originY,
      seatType: "VIP",
    });
    // 4번째 좌석(인덱스 3) 앞에 통로 한 칸
    expect(seats[3].x - seats[2].x).toBe(GRID.gapX * 2);
    expect(seats[6]).toMatchObject({
      rowName: "2",
      seatType: "NORMAL",
      y: GRID.originY + GRID.gapY,
    });
    expect(noOverlap(seats)).toBe(true);
  });

  it("잘못된 입력은 사용자 문구로 거절한다", () => {
    expect(() =>
      generateGrid({ section: " ", rows: 1, seatsPerRow: 1 }),
    ).toThrow("구역 이름");
    expect(() =>
      generateGrid({ section: "A", rows: 0, seatsPerRow: 1 }),
    ).toThrow("열 수");
  });
});

describe("generateBlocks", () => {
  it("구역을 가로로 나란히 놓고 구역 사이를 비운다", () => {
    const seats = generateBlocks({
      blocks: [
        { section: "L", rows: 2, seatsPerRow: 3 },
        { section: "C", rows: 2, seatsPerRow: 4, seatType: "VIP" },
      ],
      gapBetween: 1,
    });
    expect(seats).toHaveLength(14);
    const lRight = Math.max(
      ...seats.filter((s) => s.section === "L").map((s) => s.x),
    );
    const cLeft = Math.min(
      ...seats.filter((s) => s.section === "C").map((s) => s.x),
    );
    expect(cLeft - lRight).toBe(GRID.gapX * 2);
    expect(
      seats.filter((s) => s.section === "C").every((s) => s.seatType === "VIP"),
    ).toBe(true);
    expect(noOverlap(seats)).toBe(true);
  });
});

describe("generateArc", () => {
  it("호 위에 좌석을 놓고 전체를 무대 아래로 평행 이동하며 겹치지 않는다", () => {
    const seats = generateArc({
      section: "S",
      rows: 3,
      firstRowSeats: 8,
      seatsIncrement: 2,
      firstRadius: 200,
      angleDeg: 120,
    });
    expect(seats).toHaveLength(8 + 10 + 12);
    expect(new Set(positions(seats)).size).toBe(30);
    expect(Math.min(...seats.map((s) => s.y))).toBeGreaterThanOrEqual(
      MIN_SEAT_Y,
    );
    expect(Math.min(...seats.map((s) => s.x))).toBe(GRID.originX);
    expect(
      seats.every((s) => Number.isInteger(s.x) && Number.isInteger(s.y)),
    ).toBe(true);
    expect(noOverlap(seats)).toBe(true);
  });

  it("호 길이보다 좌석이 많으면 최대 좌석 수를 알려 주며 거절한다", () => {
    expect(() =>
      generateArc({
        section: "S",
        rows: 1,
        firstRowSeats: 40,
        firstRadius: 100,
        angleDeg: 90,
      }),
    ).toThrow(/최대 \d+석/);
  });
});
