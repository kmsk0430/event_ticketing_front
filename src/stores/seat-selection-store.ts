import { createStore } from "zustand/vanilla";

export type SeatSelectionState = {
  scheduleId: number | null;
  scheduleSeatId: number | null;
  scheduleSeatIds: number[];
};

export type SeatSelectionActions = {
  selectSeat: (scheduleId: number, scheduleSeatId: number) => void;
  clearSelection: () => void;
};

export type SeatSelectionStore = SeatSelectionState & SeatSelectionActions;

export const defaultSeatSelectionState: SeatSelectionState = {
  scheduleId: null,
  scheduleSeatId: null,
  scheduleSeatIds: [],
};

export const createSeatSelectionStore = (
  initialState: SeatSelectionState = defaultSeatSelectionState,
) =>
  createStore<SeatSelectionStore>()((set) => ({
    ...initialState,
    selectSeat: (scheduleId, scheduleSeatId) =>
      set((state) => {
        const previous =
          state.scheduleId === scheduleId ? state.scheduleSeatIds : [];
        const ids = previous.includes(scheduleSeatId)
          ? previous.filter((id) => id !== scheduleSeatId)
          : previous.length < 10
            ? [...previous, scheduleSeatId]
            : previous;
        return {
          scheduleId,
          scheduleSeatId: ids.at(-1) ?? null,
          scheduleSeatIds: ids,
        };
      }),
    clearSelection: () => set(defaultSeatSelectionState),
  }));
