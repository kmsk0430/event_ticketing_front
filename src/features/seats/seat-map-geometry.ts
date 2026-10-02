// 사용자 좌석맵·관리자 가격 편집기·관리자 배치 편집기가 같은 좌석 크기와 viewBox 계산을 쓴다.
// 좌표가 곧 배치이므로, 관리자가 보는 미리보기와 손님이 보는 좌석맵은 같은 숫자로 그려야 한다.
export const SEAT_WIDTH = 28;
export const SEAT_HEIGHT = 24;
export const MAP_PADDING = 36;
// 상단 무대 바가 y 0~32를 차지한다. 좌석의 최소 y는 이 값 이상이어야 한다.
export const STAGE_BOTTOM_Y = 32;
export const MIN_SEAT_Y = 60;

export type ViewBox = { width: number; height: number };

export function getViewBox(seats: { x: number; y: number }[]): ViewBox {
  if (seats.length === 0) return { width: 720, height: 420 };
  const maxX = Math.max(...seats.map((seat) => seat.x));
  const maxY = Math.max(...seats.map((seat) => seat.y));
  return {
    width: maxX + SEAT_WIDTH + MAP_PADDING,
    height: maxY + SEAT_HEIGHT + MAP_PADDING,
  };
}
