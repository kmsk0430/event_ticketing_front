import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiClient } from "@/shared/api/api-client";
import { authedClient } from "@/shared/api/authed-client";
import { useAuthStore } from "@/stores/auth-store";

vi.mock("@/shared/api/api-client", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/shared/api/api-client")>();
  return { ...original, apiClient: vi.fn() };
});

describe("authed client", () => {
  beforeEach(() => {
    vi.mocked(apiClient).mockReset();
    useAuthStore.setState({
      accessToken: "expired-token",
      user: null,
      status: "authenticated",
    });
  });

  it("reissues once and retries a 401 request with the fresh token", async () => {
    vi.mocked(apiClient)
      .mockRejectedValueOnce(new ApiError("만료된 토큰", 401))
      .mockResolvedValueOnce({
        grantType: "Bearer",
        accessToken: "fresh-token",
        accessTokenExpiresIn: 1800,
      })
      .mockResolvedValueOnce({ reservationId: 1 });

    await expect(authedClient("/reservations/me")).resolves.toEqual({
      reservationId: 1,
    });
    expect(apiClient).toHaveBeenCalledWith("/auth/reissue", { method: "POST" });
    expect(apiClient).toHaveBeenLastCalledWith("/reservations/me", {
      accessToken: "fresh-token",
    });
    expect(useAuthStore.getState().accessToken).toBe("fresh-token");
  });

  it("deduplicates refresh calls from concurrent 401 responses", async () => {
    vi.mocked(apiClient)
      .mockRejectedValueOnce(new ApiError("만료된 토큰", 401))
      .mockRejectedValueOnce(new ApiError("만료된 토큰", 401))
      .mockResolvedValueOnce({
        grantType: "Bearer",
        accessToken: "fresh-token",
        accessTokenExpiresIn: 1800,
      })
      .mockResolvedValueOnce("first")
      .mockResolvedValueOnce("second");

    await expect(
      Promise.all([authedClient("/first"), authedClient("/second")]),
    ).resolves.toEqual(["first", "second"]);
    expect(apiClient).toHaveBeenCalledTimes(5);
    expect(apiClient).toHaveBeenCalledWith("/auth/reissue", { method: "POST" });
  });
});
