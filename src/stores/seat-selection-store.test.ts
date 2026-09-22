import { describe, expect, it } from "vitest";
import { createSeatSelectionStore } from "@/stores/seat-selection-store";

describe("seat selection store", () => {
  it("selects and clears a seat", () => {
    const store = createSeatSelectionStore();

    store.getState().selectSeat(1, 10);

    expect(store.getState().scheduleId).toBe(1);
    expect(store.getState().scheduleSeatId).toBe(10);

    store.getState().clearSelection();

    expect(store.getState().scheduleId).toBeNull();
    expect(store.getState().scheduleSeatId).toBeNull();
  });
});

it("keeps at most ten seats and resets selection when changing schedules", () => {
  const store = createSeatSelectionStore();
  for (let id = 1; id <= 11; id++) store.getState().selectSeat(1, id);
  expect(store.getState().scheduleSeatIds).toHaveLength(10);
  store.getState().selectSeat(1, 2);
  expect(store.getState().scheduleSeatIds).not.toContain(2);
  store.getState().selectSeat(2, 20);
  expect(store.getState().scheduleSeatIds).toEqual([20]);
});
