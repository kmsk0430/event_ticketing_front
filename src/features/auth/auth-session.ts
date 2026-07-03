import type { AuthToken } from "@/features/auth/types";
import { apiClient } from "@/shared/api/api-client";
import { useAuthStore } from "@/stores/auth-store";

let refreshing: Promise<string> | null = null;

export function refreshAccessToken(): Promise<string> {
  refreshing ??= apiClient<AuthToken>("/auth/reissue", { method: "POST" })
    .then(({ accessToken }) => {
      useAuthStore.getState().setAccessToken(accessToken);
      return accessToken;
    })
    .catch((error: unknown) => {
      useAuthStore.getState().clear();
      throw error;
    })
    .finally(() => {
      refreshing = null;
    });

  return refreshing;
}

export async function restoreSession() {
  const { accessToken, status, startLoading } = useAuthStore.getState();

  if (accessToken || status === "loading") return;

  startLoading();
  try {
    await refreshAccessToken();
  } catch {
    // refreshAccessToken이 anonymous 상태로 전환한다.
  }
}
