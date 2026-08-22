import { create } from "zustand";
import type { AuthUser } from "@/features/auth/types";

export type AuthStatus = "idle" | "loading" | "authenticated" | "anonymous";

type AuthState = {
  accessToken: string | null;
  user: AuthUser | null;
  status: AuthStatus;
  startLoading: () => void;
  setAuth: (accessToken: string, user?: AuthUser) => void;
  setAccessToken: (accessToken: string) => void;
  setUser: (user: AuthUser) => void;
  clear: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  status: "idle",
  startLoading: () => set({ status: "loading" }),
  setAuth: (accessToken, user) =>
    set({ accessToken, user: user ?? null, status: "authenticated" }),
  setAccessToken: (accessToken) =>
    set({ accessToken, status: "authenticated" }),
  setUser: (user) => set({ user }),
  clear: () => set({ accessToken: null, user: null, status: "anonymous" }),
}));
