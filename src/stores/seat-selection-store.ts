import { createStore } from "zustand/vanilla";

export type SeatSelectionState = {
  scheduleId: number | null;
  scheduleSeatId: number | null;
};

export type SeatSelectionActions = {
  selectSeat: (scheduleId: number, scheduleSeatId: number) => void;
  clearSelection: () => void;
};

export type SeatSelectionStore = SeatSelectionState & SeatSelectionActions;

export const defaultSeatSelectionState: SeatSelectionState = {
  scheduleId: null,
  scheduleSeatId: null,
};

export const createSeatSelectionStore = (
  initialState: SeatSelectionState = defaultSeatSelectionState,
) =>
  createStore<SeatSelectionStore>()((set) => ({
    ...initialState,
    selectSeat: (scheduleId, scheduleSeatId) =>
      set({ scheduleId, scheduleSeatId }),
    clearSelection: () => set(defaultSeatSelectionState),
  }));
