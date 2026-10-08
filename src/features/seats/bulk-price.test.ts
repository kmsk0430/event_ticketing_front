import { describe, expect, it, vi } from "vitest";
import { updateSelectedSeatPrices } from "./bulk-price";
import { updateSeatPrice } from "./api";
vi.mock("./api", () => ({ updateSeatPrice: vi.fn() }));
describe("선택 좌석 가격 변경", () => {
  it("중복 ID를 제거하고 일부 실패에도 나머지 좌석을 처리한다", async () => {
    vi.mocked(updateSeatPrice).mockImplementation(async (id) => {
      if (id === 3) throw new Error("locked");
      return { id } as Awaited<ReturnType<typeof updateSeatPrice>>;
    });
    const result = await updateSelectedSeatPrices([1, 2, 3, 4, 5, 6, 1], 20000);
    expect(result.updatedIds).toEqual([1, 2, 4, 5, 6]);
    expect(result.failures).toEqual([{ seatId: 3, error: expect.any(Error) }]);
    expect(updateSeatPrice).toHaveBeenCalledTimes(6);
    expect(updateSeatPrice).toHaveBeenCalledWith(6, 20000);
  });
});
