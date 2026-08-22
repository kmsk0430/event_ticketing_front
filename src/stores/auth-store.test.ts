import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "@/stores/auth-store";

describe("auth store", () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: null,
      user: null,
      status: "idle",
    });
  });

  it("keeps the access token in memory and clears the session", () => {
    useAuthStore.getState().setAuth("access-token", {
      memberId: 1,
      loginId: "member",
      name: "tester",
      role: "USER",
    });

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: "access-token",
      status: "authenticated",
      user: { memberId: 1, loginId: "member" },
    });

    useAuthStore.getState().clear();

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: null,
      user: null,
      status: "anonymous",
    });
  });

  it("stores the fetched user without touching the token", () => {
    useAuthStore.getState().setAccessToken("access-token");
    useAuthStore.getState().setUser({
      memberId: 2,
      loginId: "admin1",
      name: "관리자",
      role: "ADMIN",
    });

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: "access-token",
      status: "authenticated",
      user: { memberId: 2, role: "ADMIN" },
    });
  });
});
