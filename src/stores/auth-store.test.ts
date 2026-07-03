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
});
