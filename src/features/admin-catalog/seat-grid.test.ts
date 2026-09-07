import { describe, expect, it } from "vitest";
import {
  buildSeatGridRows,
  SEAT_GRID_GAP_X,
  SEAT_GRID_GAP_Y,
  SEAT_GRID_ORIGIN_X,
  SEAT_GRID_ORIGIN_Y,
} from "./seat-grid";

describe("buildSeatGridRows", () => {
  it("makes one bulk request per row with sequential numbering", () => {
    const rows = buildSeatGridRows({
      section: "A",
      rows: 3,
      seatsPerRow: 10,
      seatType: "VIP",
    });

    expect(rows).toHaveLength(3);
    expect(rows.map((row) => row.rowName)).toEqual(["1", "2", "3"]);
    expect(rows[0]).toMatchObject({
      section: "A",
      startNumber: 1,
      endNumber: 10,
      startX: SEAT_GRID_ORIGIN_X,
      startY: SEAT_GRID_ORIGIN_Y,
      gapX: SEAT_GRID_GAP_X,
      seatType: "VIP",
    });
    // 열 사이 간격은 좌석 높이(24)보다 커야 겹치지 않는다.
    expect(rows[1].startY - rows[0].startY).toBe(SEAT_GRID_GAP_Y);
    expect(SEAT_GRID_GAP_Y).toBeGreaterThan(24);
    expect(SEAT_GRID_GAP_X).toBeGreaterThan(28);
  });

  it("places a new grid below existing seats", () => {
    const rows = buildSeatGridRows(
      { section: "B", rows: 1, seatsPerRow: 4, seatType: "NORMAL" },
      [{ y: 80 }, { y: 176 }],
    );

    expect(rows[0].startY).toBe(176 + SEAT_GRID_GAP_Y * 2);
  });

  it("rejects an empty section and non-positive sizes", () => {
    expect(() =>
      buildSeatGridRows({
        section: " ",
        rows: 1,
        seatsPerRow: 1,
        seatType: "NORMAL",
      }),
    ).toThrow("구역 이름");
    expect(() =>
      buildSeatGridRows({
        section: "A",
        rows: 0,
        seatsPerRow: 1,
        seatType: "NORMAL",
      }),
    ).toThrow("열 수");
    expect(() =>
      buildSeatGridRows({
        section: "A",
        rows: 1,
        seatsPerRow: 1.5,
        seatType: "NORMAL",
      }),
    ).toThrow("열당 좌석 수");
  });
});
