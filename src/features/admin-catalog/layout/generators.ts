import {
  MIN_SEAT_Y,
  SEAT_HEIGHT,
  SEAT_WIDTH,
} from "@/features/seats/seat-map-geometry";
import type { VenueSeatType } from "../types";

// 좌석 28×24가 겹치지 않는 최소 간격. 템플릿 기본 간격은 이보다 조금 넓게 둔다.
export const GRID = {
  originX: 60,
  originY: 80,
  gapX: 36,
  gapY: 32,
  minGapX: SEAT_WIDTH + 6,
  minGapY: SEAT_HEIGHT + 6,
  // 호 위에서는 좌석이 기울어져 놓이므로 축 정렬 박스가 안 겹치려면 대각선(약 36.9)보다 넓어야 한다.
  arcSpacing: 38,
  arcRadiusStep: 40,
} as const;

// 아직 저장되지 않은 좌석. 저장 시 POST /seats/batch 본문이 된다.
export type GeneratedSeat = {
  section: string;
  rowName: string;
  seatNumber: string;
  x: number;
  y: number;
  seatType: VenueSeatType;
};

export type RowNaming = "number" | "alpha";

export function rowLabel(index: number, naming: RowNaming) {
  if (naming === "number") return String(index + 1);
  // A..Z, AA..AZ, BA.. 식으로 이어간다.
  let label = "";
  let value = index;
  do {
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26) - 1;
  } while (value >= 0);
  return label;
}

export type GridInput = {
  section: string;
  rows: number;
  seatsPerRow: number;
  rowNaming?: RowNaming;
  startNumber?: number;
  // k석마다 통로 한 칸(gapX)을 비운다. 0이면 통로 없음. 번호는 건너뛰지 않는다.
  aisleEvery?: number;
  seatType?: VenueSeatType;
  // 앞에서부터 이 열 수만큼 VIP로 둔다.
  vipRows?: number;
  originX?: number;
  originY?: number;
  gapX?: number;
  gapY?: number;
};

export function generateGrid(input: GridInput): GeneratedSeat[] {
  const section = input.section.trim();
  if (!section) throw new Error("구역 이름을 입력해 주세요.");
  assertPositiveInt(input.rows, "열 수");
  assertPositiveInt(input.seatsPerRow, "열당 좌석 수");
  const naming = input.rowNaming ?? "number";
  const start = input.startNumber ?? 1;
  const aisle = input.aisleEvery ?? 0;
  const gapX = input.gapX ?? GRID.gapX;
  const gapY = input.gapY ?? GRID.gapY;
  const originX = input.originX ?? GRID.originX;
  const originY = input.originY ?? GRID.originY;
  const seats: GeneratedSeat[] = [];
  for (let r = 0; r < input.rows; r++) {
    for (let c = 0; c < input.seatsPerRow; c++) {
      const aisles = aisle > 0 ? Math.floor(c / aisle) : 0;
      seats.push({
        section,
        rowName: rowLabel(r, naming),
        seatNumber: String(start + c),
        x: originX + c * gapX + aisles * gapX,
        y: originY + r * gapY,
        seatType:
          r < (input.vipRows ?? 0) ? "VIP" : (input.seatType ?? "NORMAL"),
      });
    }
  }
  return seats;
}

export type BlocksInput = {
  blocks: {
    section: string;
    rows: number;
    seatsPerRow: number;
    seatType?: VenueSeatType;
  }[];
  // 구역 사이 빈 칸 수(gapX 단위)
  gapBetween?: number;
  rowNaming?: RowNaming;
  originX?: number;
  originY?: number;
};

// 좌·중·우처럼 독립 그리드를 x 오프셋을 누적해 나란히 놓는다.
export function generateBlocks(input: BlocksInput): GeneratedSeat[] {
  if (input.blocks.length === 0)
    throw new Error("구역을 하나 이상 입력해 주세요.");
  const gapBetween = input.gapBetween ?? 1;
  let originX = input.originX ?? GRID.originX;
  const seats: GeneratedSeat[] = [];
  for (const block of input.blocks) {
    seats.push(
      ...generateGrid({
        ...block,
        rowNaming: input.rowNaming,
        originX,
        originY: input.originY ?? GRID.originY,
      }),
    );
    originX += (block.seatsPerRow + gapBetween) * GRID.gapX;
  }
  return seats;
}

export type ArcInput = {
  section: string;
  rows: number;
  firstRowSeats: number;
  seatsIncrement?: number;
  firstRadius?: number;
  radiusStep?: number;
  angleDeg?: number;
  seatType?: VenueSeatType;
  rowNaming?: RowNaming;
  originX?: number;
  originY?: number;
};

/**
 * 부채꼴. 중심이 무대 쪽(위)에 있고 호가 아래로 볼록하다. 좌석 폭을 호 길이로 나눈 값이 열의 최대 좌석 수다.
 * 반환 좌표는 정수이며 최소 x·y가 origin 이상이 되도록 전체를 평행 이동한다.
 */
export function generateArc(input: ArcInput): GeneratedSeat[] {
  const section = input.section.trim();
  if (!section) throw new Error("구역 이름을 입력해 주세요.");
  assertPositiveInt(input.rows, "열 수");
  assertPositiveInt(input.firstRowSeats, "첫 열 좌석 수");
  const increment = input.seatsIncrement ?? 2;
  const r0 = input.firstRadius ?? 220;
  const step = input.radiusStep ?? GRID.arcRadiusStep;
  const angle = ((input.angleDeg ?? 120) * Math.PI) / 180;
  const naming = input.rowNaming ?? "number";
  const raw: GeneratedSeat[] = [];
  for (let r = 0; r < input.rows; r++) {
    const radius = r0 + r * step;
    const count = input.firstRowSeats + r * increment;
    const maxCount = Math.max(
      1,
      Math.floor((radius * angle) / GRID.arcSpacing),
    );
    if (count > maxCount) {
      throw new Error(
        `${rowLabel(r, naming)}열에 ${count}석은 들어가지 않습니다. 반지름 ${radius}·중심각 ${input.angleDeg ?? 120}°에서 최대 ${maxCount}석입니다.`,
      );
    }
    for (let c = 0; c < count; c++) {
      const phi = count === 1 ? 0 : -angle / 2 + (angle * c) / (count - 1);
      raw.push({
        section,
        rowName: rowLabel(r, naming),
        seatNumber: String(c + 1),
        x: Math.round(radius * Math.sin(phi)),
        y: Math.round(radius * Math.cos(phi)),
        seatType: input.seatType ?? "NORMAL",
      });
    }
  }
  const minX = Math.min(...raw.map((s) => s.x));
  const minY = Math.min(...raw.map((s) => s.y));
  const dx = (input.originX ?? GRID.originX) - minX;
  const dy = Math.max(input.originY ?? GRID.originY, MIN_SEAT_Y) - minY;
  return raw.map((s) => ({ ...s, x: s.x + dx, y: s.y + dy }));
}

function assertPositiveInt(value: number, label: string) {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${label}는 1 이상의 정수여야 합니다.`);
  }
}
