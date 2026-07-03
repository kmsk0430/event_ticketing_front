import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/api/api-client";

describe("api client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends credentials without a content type for a bodyless reissue", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: "200",
          status: "OK",
          message: "OK",
          data: {
            grantType: "Bearer",
            accessToken: "access-token",
            accessTokenExpiresIn: 1800,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await apiClient("/auth/reissue", { method: "POST" });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe("include");
    expect(new Headers(init.headers).has("Content-Type")).toBe(false);
  });

  it("adds the bearer token to authenticated requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: "200",
          status: "OK",
          message: "OK",
          data: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await apiClient("/auth/logout", {
      method: "POST",
      accessToken: "access-token",
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("Authorization")).toBe(
      "Bearer access-token",
    );
  });
});
