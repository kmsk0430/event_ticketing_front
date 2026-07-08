import { describe, expect, it } from "vitest";
import { isSeatsQuery, queryKeys } from "./query-keys";

describe("query keys", () => {
  it("matches schedule seat queries only", () => {
    expect(isSeatsQuery({ queryKey: queryKeys.seats(10) })).toBe(true);
    expect(isSeatsQuery({ queryKey: queryKeys.schedule(10) })).toBe(false);
    expect(isSeatsQuery({ queryKey: queryKeys.myReservations() })).toBe(false);
    expect(isSeatsQuery({ queryKey: queryKeys.myPayments() })).toBe(false);
  });
});
