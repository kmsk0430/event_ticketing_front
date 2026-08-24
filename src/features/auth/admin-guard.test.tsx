import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/stores/auth-store";
import { AdminGuard } from "./admin-guard";

const replace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/admin",
}));

function setAuthState(
  state: Partial<ReturnType<typeof useAuthStore.getState>>,
) {
  useAuthStore.setState(state);
}

describe("AdminGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAuthState({ accessToken: null, user: null, status: "idle" });
  });

  it("shows a checking state while the session is loading", () => {
    setAuthState({ status: "loading" });

    render(
      <AdminGuard>
        <p>admin content</p>
      </AdminGuard>,
    );

    expect(
      screen.getByText("관리자 권한을 확인하고 있습니다."),
    ).toBeInTheDocument();
    expect(screen.queryByText("admin content")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("redirects anonymous users to login with the next path", () => {
    setAuthState({ status: "anonymous" });

    render(
      <AdminGuard>
        <p>admin content</p>
      </AdminGuard>,
    );

    expect(replace).toHaveBeenCalledWith("/login?next=%2Fadmin");
    expect(screen.queryByText("admin content")).not.toBeInTheDocument();
  });

  it("waits without judging while the user info is not loaded yet", () => {
    setAuthState({ accessToken: "token", user: null, status: "authenticated" });

    render(
      <AdminGuard>
        <p>admin content</p>
      </AdminGuard>,
    );

    expect(replace).not.toHaveBeenCalled();
    expect(screen.queryByText("admin content")).not.toBeInTheDocument();
  });

  it("redirects non-admin users to home", () => {
    setAuthState({
      accessToken: "token",
      status: "authenticated",
      user: { memberId: 1, loginId: "test1", name: "tester", role: "USER" },
    });

    render(
      <AdminGuard>
        <p>admin content</p>
      </AdminGuard>,
    );

    expect(replace).toHaveBeenCalledWith("/");
    expect(screen.queryByText("admin content")).not.toBeInTheDocument();
  });

  it.each(["ADMIN", "SUPER_ADMIN"] as const)(
    "renders children for %s role",
    (role) => {
      setAuthState({
        accessToken: "token",
        status: "authenticated",
        user: { memberId: 1, loginId: "admin1", name: "관리자", role },
      });

      render(
        <AdminGuard>
          <p>admin content</p>
        </AdminGuard>,
      );

      expect(screen.getByText("admin content")).toBeInTheDocument();
      expect(replace).not.toHaveBeenCalled();
    },
  );
});
