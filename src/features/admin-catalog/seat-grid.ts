import type { VenueSeatRowRequest, VenueSeatType } from "./types";

// 사용자 좌석맵(features/seats/components/seat-map.tsx)이 좌석을 28×24로 그리고 상단 y 0~32에 무대를 그린다.
// 관리자는 좌표를 입력하지 않으며, 아래 상수로 겹치지 않는 그리드 좌표를 계산한다.
export const SEAT_GRID_ORIGIN_X = 60;
export const SEAT_GRID_ORIGIN_Y = 80;
export const SEAT_GRID_GAP_X = 36;
export const SEAT_GRID_GAP_Y = 32;

export type SeatGridInput = {
  section: string;
  rows: number;
  seatsPerRow: number;
  seatType: VenueSeatType;
};

/**
 * 구역 하나를 `rows × seatsPerRow` 그리드로 만드는 열 단위 요청 목록을 만든다.
 * 이미 좌석이 있는 공연장이면 기존 좌석 아래에 배치해 좌표가 겹치지 않게 한다.
 * (구역·열·번호) 중복은 백엔드 unique 제약이 409로 막는다.
 */
export function buildSeatGridRows(
  input: SeatGridInput,
  existingSeats: { y: number }[] = [],
): VenueSeatRowRequest[] {
  const section = input.section.trim();
  if (!section) throw new Error("구역 이름을 입력해 주세요.");
  if (!Number.isInteger(input.rows) || input.rows < 1) {
    throw new Error("열 수는 1 이상의 정수여야 합니다.");
  }
  if (!Number.isInteger(input.seatsPerRow) || input.seatsPerRow < 1) {
    throw new Error("열당 좌석 수는 1 이상의 정수여야 합니다.");
  }

  const startY =
    existingSeats.length === 0
      ? SEAT_GRID_ORIGIN_Y
      : Math.max(...existingSeats.map((seat) => seat.y)) + SEAT_GRID_GAP_Y * 2;

  return Array.from({ length: input.rows }, (_, index) => ({
    section,
    rowName: String(index + 1),
    startNumber: 1,
    endNumber: input.seatsPerRow,
    startX: SEAT_GRID_ORIGIN_X,
    startY: startY + index * SEAT_GRID_GAP_Y,
    gapX: SEAT_GRID_GAP_X,
    seatType: input.seatType,
  }));
}
