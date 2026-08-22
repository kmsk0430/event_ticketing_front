import { getMyInfo } from "@/features/auth/api";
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
    await loadMyInfo();
  } catch {
    // refreshAccessToken이 anonymous 상태로 전환한다.
  }
}

/**
 * 내 정보를 조회해 store를 채운다. 관리자 화면 분기(role)와 화면 표시용이며,
 * 실패해도 인증 상태 자체는 유지한다(접근 통제의 최종선은 서버 권한 검사).
 */
export async function loadMyInfo() {
  try {
    const me = await getMyInfo();
    useAuthStore.getState().setUser({
      memberId: me.id,
      loginId: me.loginId,
      name: me.name,
      role: me.role,
    });
  } catch {
    // 사용자 정보는 부가 정보다. 실패 시 화면은 비관리자로 동작하고 서버 검사가 접근을 막는다.
  }
}
