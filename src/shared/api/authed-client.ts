import { ApiError, apiRequest } from "@/shared/api/api-client";
import type { ApiResult } from "@/shared/api/api-client";
import { refreshAccessToken } from "@/features/auth/auth-session";
import { useAuthStore } from "@/stores/auth-store";

// 성공 응답의 HTTP 상태까지 필요한 호출용. 401 재발급 재시도는 authedClient와 동일하다.
export async function authedRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResult<T>> {
  const accessToken = useAuthStore.getState().accessToken ?? undefined;

  try {
    return await apiRequest<T>(path, { ...options, accessToken });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    const freshAccessToken = await refreshAccessToken();
    return apiRequest<T>(path, { ...options, accessToken: freshAccessToken });
  }
}

export async function authedClient<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { data } = await authedRequest<T>(path, options);

  return data;
}
