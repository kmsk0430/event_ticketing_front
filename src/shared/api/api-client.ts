import type { ApiResponse } from "@/shared/api/types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080/api";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly detail?: string | null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ApiRequestOptions = RequestInit & {
  accessToken?: string;
};

// 성공 응답의 HTTP 상태까지 필요한 호출용. 결제 승인은 200(예약 확정 완료)과
// 202(확정은 자동 복구 진행 중)를 구분해야 하는데, 본문 data만으로는 구분되지 않는다.
export type ApiResult<T> = {
  data: T;
  httpStatus: number;
};

export async function apiRequest<T>(
  path: string,
  { accessToken, headers, ...options }: ApiRequestOptions = {},
): Promise<ApiResult<T>> {
  const requestHeaders = new Headers(headers);

  if (accessToken) requestHeaders.set("Authorization", `Bearer ${accessToken}`);
  if (
    options.body != null &&
    !(options.body instanceof FormData) &&
    !requestHeaders.has("Content-Type")
  ) {
    requestHeaders.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: requestHeaders,
  });

  const payload = (await response.json()) as ApiResponse<T>;

  if (!response.ok) {
    throw new ApiError(
      payload.message,
      response.status,
      payload.code,
      payload.detail,
    );
  }

  return { data: payload.data, httpStatus: response.status };
}

export async function apiClient<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { data } = await apiRequest<T>(path, options);

  return data;
}
