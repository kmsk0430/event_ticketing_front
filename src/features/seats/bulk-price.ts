import { updateSeatPrice } from "./api";

// 기존 좌석별 API를 제한된 동시 요청으로 묶고, 일부 실패도 좌석별로 보고한다.
export async function updateSelectedSeatPrices(
  seatIds: number[],
  price: number,
) {
  const updatedIds: number[] = [];
  const failures: { seatId: number; error: unknown }[] = [];
  const uniqueIds = [...new Set(seatIds)];
  for (let start = 0; start < uniqueIds.length; start += 5) {
    const ids = uniqueIds.slice(start, start + 5);
    const results = await Promise.allSettled(
      ids.map((id) => updateSeatPrice(id, price)),
    );
    results.forEach((result, index) => {
      if (result.status === "fulfilled") updatedIds.push(ids[index]);
      else failures.push({ seatId: ids[index], error: result.reason });
    });
  }
  return { updatedIds, failures };
}
