import {
  MIN_SEAT_Y,
  SEAT_HEIGHT,
  SEAT_WIDTH,
} from "@/features/seats/seat-map-geometry";
import type {
  AdminVenueSeat,
  VenueSeatBatchUpdateItem,
  VenueSeatType,
} from "../types";
import { GRID, type GeneratedSeat } from "./generators";

/**
 * 편집기 캔버스에 올라가는 좌석. 서버 좌석(id 있음)과 초안 좌석(id null)을 한 목록으로 다룬다.
 * key는 화면용 식별자다. 서버 좌석은 "s<id>", 초안은 "d<n>".
 */
export type LayoutSeat = {
  key: string;
  id: number | null;
  section: string;
  rowName: string;
  seatNumber: string;
  x: number;
  y: number;
  seatType: VenueSeatType;
  active: boolean;
};

let draftSequence = 0;

export function fromServerSeats(seats: AdminVenueSeat[]): LayoutSeat[] {
  return seats.map((seat) => ({
    key: `s${seat.id}`,
    id: seat.id,
    section: seat.section,
    rowName: seat.rowName,
    seatNumber: seat.seatNumber,
    x: seat.x,
    y: seat.y,
    seatType: seat.seatType,
    active: seat.active,
  }));
}

export function toDraftSeats(generated: GeneratedSeat[]): LayoutSeat[] {
  return generated.map((seat) => ({
    key: `d${++draftSequence}`,
    id: null,
    ...seat,
    active: true,
  }));
}

export function positionKey(
  seat: Pick<LayoutSeat, "section" | "rowName" | "seatNumber">,
) {
  return `${seat.section}/${seat.rowName}/${seat.seatNumber}`;
}

// 그리드 간격에 맞춰 반올림한다. 드래그 이동·배치 위치 선택에서 쓴다.
export function snap(value: number, origin: number, gap: number) {
  return origin + Math.round((value - origin) / gap) * gap;
}
export function snapPoint(point: { x: number; y: number }) {
  return {
    x: Math.max(0, snap(point.x, GRID.originX, GRID.gapX)),
    y: Math.max(MIN_SEAT_Y, snap(point.y, GRID.originY, GRID.gapY)),
  };
}
export function snapDelta(delta: { x: number; y: number }) {
  return {
    x: Math.round(delta.x / GRID.gapX) * GRID.gapX || 0,
    y: Math.round(delta.y / GRID.gapY) * GRID.gapY || 0,
  };
}

export type Rect = { x1: number; y1: number; x2: number; y2: number };

export function seatsInRect(seats: LayoutSeat[], rect: Rect) {
  const left = Math.min(rect.x1, rect.x2);
  const right = Math.max(rect.x1, rect.x2);
  const top = Math.min(rect.y1, rect.y2);
  const bottom = Math.max(rect.y1, rect.y2);
  return seats.filter(
    (seat) =>
      seat.x + SEAT_WIDTH >= left &&
      seat.x <= right &&
      seat.y + SEAT_HEIGHT >= top &&
      seat.y <= bottom,
  );
}

export function moveSeats(
  seats: LayoutSeat[],
  keys: Set<string>,
  delta: { x: number; y: number },
) {
  if (delta.x === 0 && delta.y === 0) return seats;
  // 어떤 좌석도 무대 위(y < MIN_SEAT_Y)나 음수 좌표로 가지 않게 이동량을 깎는다.
  const moving = seats.filter((seat) => keys.has(seat.key));
  const minX = Math.min(...moving.map((seat) => seat.x + delta.x));
  const minY = Math.min(...moving.map((seat) => seat.y + delta.y));
  const dx = minX < 0 ? delta.x - minX : delta.x;
  const dy = minY < MIN_SEAT_Y ? delta.y + (MIN_SEAT_Y - minY) : delta.y;
  return seats.map((seat) =>
    keys.has(seat.key) ? { ...seat, x: seat.x + dx, y: seat.y + dy } : seat,
  );
}

export function patchSeats(
  seats: LayoutSeat[],
  keys: Set<string>,
  patch: Partial<Pick<LayoutSeat, "section" | "rowName" | "seatType">>,
) {
  return seats.map((seat) =>
    keys.has(seat.key) ? { ...seat, ...patch } : seat,
  );
}

// 초안 좌석은 목록에서 제거하고, 서버 좌석은 비활성화 표시만 한다(물리 삭제 없음).
export function removeOrDeactivate(seats: LayoutSeat[], keys: Set<string>) {
  return seats
    .filter((seat) => !(keys.has(seat.key) && seat.id === null))
    .map((seat) =>
      keys.has(seat.key) && seat.id !== null
        ? { ...seat, active: false }
        : seat,
    );
}

export function findDuplicatePositions(seats: LayoutSeat[]) {
  const owners = new Map<string, string[]>();
  for (const seat of seats) {
    const list = owners.get(positionKey(seat)) ?? [];
    list.push(seat.key);
    owners.set(positionKey(seat), list);
  }
  return new Set([...owners.values()].filter((list) => list.length > 1).flat());
}

export function findOverlaps(seats: LayoutSeat[]) {
  const overlapping = new Set<string>();
  const active = seats.filter((seat) => seat.active);
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      if (
        Math.abs(a.x - b.x) < SEAT_WIDTH &&
        Math.abs(a.y - b.y) < SEAT_HEIGHT
      ) {
        overlapping.add(a.key);
        overlapping.add(b.key);
      }
    }
  }
  return overlapping;
}

export function isDirty(original: AdminVenueSeat[], current: LayoutSeat[]) {
  const { creates, updates } = buildSaveRequests(original, current);
  return creates.length > 0 || updates.length > 0;
}

/**
 * 저장 요청으로 변환한다. 초안은 생성, 서버 좌석 중 바뀐 것만 수정에 넣는다.
 * 비활성화는 active=false로 전달한다. 서버가 다시 활성화하는 경로는 없다.
 */
export function buildSaveRequests(
  original: AdminVenueSeat[],
  current: LayoutSeat[],
) {
  const byId = new Map(original.map((seat) => [seat.id, seat]));
  const creates: GeneratedSeat[] = [];
  const updates: VenueSeatBatchUpdateItem[] = [];
  for (const seat of current) {
    if (seat.id === null) {
      creates.push({
        section: seat.section,
        rowName: seat.rowName,
        seatNumber: seat.seatNumber,
        x: seat.x,
        y: seat.y,
        seatType: seat.seatType,
      });
      continue;
    }
    const before = byId.get(seat.id);
    if (!before) continue;
    const changed =
      before.section !== seat.section ||
      before.rowName !== seat.rowName ||
      before.seatNumber !== seat.seatNumber ||
      before.x !== seat.x ||
      before.y !== seat.y ||
      before.seatType !== seat.seatType ||
      before.active !== seat.active;
    if (!changed) continue;
    updates.push({
      seatId: seat.id,
      section: seat.section,
      rowName: seat.rowName,
      seatNumber: seat.seatNumber,
      x: seat.x,
      y: seat.y,
      seatType: seat.seatType,
      active: before.active && !seat.active ? false : null,
    });
  }
  return { creates, updates };
}

export function summarize(seats: LayoutSeat[]) {
  const bySection = new Map<
    string,
    { total: number; active: number; vip: number }
  >();
  for (const seat of seats) {
    const entry = bySection.get(seat.section) ?? {
      total: 0,
      active: 0,
      vip: 0,
    };
    entry.total += 1;
    if (seat.active) entry.active += 1;
    if (seat.seatType === "VIP") entry.vip += 1;
    bySection.set(seat.section, entry);
  }
  return [...bySection.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([section, counts]) => ({ section, ...counts }));
}
