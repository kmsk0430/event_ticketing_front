"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import {
  createSeatSelectionStore,
  type SeatSelectionStore,
} from "@/stores/seat-selection-store";

type SeatSelectionStoreApi = ReturnType<typeof createSeatSelectionStore>;

const SeatSelectionContext = createContext<SeatSelectionStoreApi | null>(null);

export function SeatSelectionProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createSeatSelectionStore);

  return (
    <SeatSelectionContext.Provider value={store}>
      {children}
    </SeatSelectionContext.Provider>
  );
}

export function useSeatSelectionStore<T>(
  selector: (store: SeatSelectionStore) => T,
): T {
  const store = useContext(SeatSelectionContext);

  if (store === null) {
    throw new Error(
      "useSeatSelectionStore must be used within SeatSelectionProvider.",
    );
  }

  return useStore(store, selector);
}
