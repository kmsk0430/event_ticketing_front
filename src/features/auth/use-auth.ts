"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { login, logout } from "@/features/auth/api";
import { loadMyInfo } from "@/features/auth/auth-session";
import type { LoginRequest } from "@/features/auth/types";
import { useAuthStore } from "@/stores/auth-store";

export function useAuth() {
  const queryClient = useQueryClient();
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const clear = useAuthStore((state) => state.clear);

  const loginMutation = useMutation({
    mutationFn: (request: LoginRequest) => login(request),
    onSuccess: ({ accessToken }) => {
      useAuthStore.getState().setAuth(accessToken);
      void loadMyInfo();
    },
  });

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSettled: () => {
      clear();
      queryClient.clear();
    },
  });

  return {
    status,
    user,
    isAuthenticated: status === "authenticated",
    login: loginMutation.mutateAsync,
    logout: logoutMutation.mutateAsync,
    loginError: loginMutation.error,
    isLoggingIn: loginMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
  };
}
