import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiClient, apiRequest } from "@/shared/api/api-client";
import { authedClient, authedRequest } from "@/shared/api/authed-client";
import { useAuthStore } from "@/stores/auth-store";

// authedClient/authedRequest는 apiRequest를, 토큰 재발급은 apiClient를 사용하므로 둘 다 대체한다.
vi.mock("@/shared/api/api-client", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/shared/api/api-client")>();
  return { ...original, apiClient: vi.fn(), apiRequest: vi.fn() };
});

function ok<T>(data: T, httpStatus = 200) {
  return { data, httpStatus };
}

describe("authed client", () => {
  beforeEach(() => {
    vi.mocked(apiClient).mockReset();
    vi.mocked(apiRequest).mockReset();
    useAuthStore.setState({
      accessToken: "expired-token",
      user: null,
      status: "authenticated",
    });
  });

  it("reissues once and retries a 401 request with the fresh token", async () => {
    vi.mocked(apiRequest)
      .mockRejectedValueOnce(new ApiError("만료된 토큰", 401))
      .mockResolvedValueOnce(ok({ reservationId: 1 }));
    vi.mocked(apiClient).mockResolvedValueOnce({
      grantType: "Bearer",
      accessToken: "fresh-token",
      accessTokenExpiresIn: 1800,
    });

    await expect(authedClient("/reservations/me")).resolves.toEqual({
      reservationId: 1,
    });
    expect(apiClient).toHaveBeenCalledWith("/auth/reissue", { method: "POST" });
    expect(apiRequest).toHaveBeenLastCalledWith("/reservations/me", {
      accessToken: "fresh-token",
    });
    expect(useAuthStore.getState().accessToken).toBe("fresh-token");
  });

  it("deduplicates refresh calls from concurrent 401 responses", async () => {
    vi.mocked(apiRequest)
      .mockRejectedValueOnce(new ApiError("만료된 토큰", 401))
      .mockRejectedValueOnce(new ApiError("만료된 토큰", 401))
      .mockResolvedValueOnce(ok("first"))
      .mockResolvedValueOnce(ok("second"));
    vi.mocked(apiClient).mockResolvedValueOnce({
      grantType: "Bearer",
      accessToken: "fresh-token",
      accessTokenExpiresIn: 1800,
    });

    await expect(
      Promise.all([authedClient("/first"), authedClient("/second")]),
    ).resolves.toEqual(["first", "second"]);
    // 최초 401 2건 + 재시도 2건. 재발급은 두 요청이 공유하므로 apiClient는 한 번만 호출된다.
    expect(apiRequest).toHaveBeenCalledTimes(4);
    expect(apiClient).toHaveBeenCalledTimes(1);
    expect(apiClient).toHaveBeenCalledWith("/auth/reissue", { method: "POST" });
  });

  // 결제 승인은 200/202를 구분해야 해서 본문뿐 아니라 HTTP 상태도 필요하다.
  it("exposes the http status for callers that need it", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce(ok({ paymentId: 1 }, 202));

    await expect(authedRequest("/payments/toss/confirm")).resolves.toEqual({
      data: { paymentId: 1 },
      httpStatus: 202,
    });
  });
});
