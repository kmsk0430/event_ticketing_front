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

  // 로그인 직후 이동 경로가 역할(관리자 여부)에 따라 달라지므로 내 정보 조회까지 기다린 뒤 사용자 정보를 돌려준다.
  // loadMyInfo는 실패해도 던지지 않아 역할을 모르면 null이 되고, 그때는 일반 사용자 경로로 간다.
  const loginMutation = useMutation({
    mutationFn: async (request: LoginRequest) => {
      const { accessToken } = await login(request);
      useAuthStore.getState().setAuth(accessToken);
      await loadMyInfo();
      return useAuthStore.getState().user;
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
