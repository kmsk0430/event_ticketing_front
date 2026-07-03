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
