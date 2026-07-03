import { ApiError, apiClient } from "@/shared/api/api-client";
import { refreshAccessToken } from "@/features/auth/auth-session";
import { useAuthStore } from "@/stores/auth-store";

export async function authedClient<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const accessToken = useAuthStore.getState().accessToken ?? undefined;

  try {
    return await apiClient<T>(path, { ...options, accessToken });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    const freshAccessToken = await refreshAccessToken();
    return apiClient<T>(path, { ...options, accessToken: freshAccessToken });
  }
}
