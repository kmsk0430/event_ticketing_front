import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/features/auth/types";
import { SiteHeader } from "./site-header";

const authState = vi.hoisted(() => ({
  current: {
    status: "authenticated",
    isAuthenticated: true,
    isLoggingOut: false,
    logout: vi.fn(),
    user: null as AuthUser | null,
  },
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/features/auth/use-auth", () => ({
  useAuth: () => authState.current,
}));

function user(role: AuthUser["role"]): AuthUser {
  return { memberId: 1, loginId: "x", name: "x", role };
}

describe("SiteHeader 관리자 링크", () => {
  it("관리자 계정이면 관리자 링크를 보여 준다", () => {
    authState.current.user = user("SUPER_ADMIN");
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "관리자" })).toHaveAttribute(
      "href",
      "/admin",
    );
  });

  it("일반 사용자에게는 관리자 링크가 없다", () => {
    authState.current.user = user("USER");
    render(<SiteHeader />);
    expect(
      screen.queryByRole("link", { name: "관리자" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "내 예약" })).toBeInTheDocument();
  });

  it("역할을 아직 모르면 관리자 링크를 보여 주지 않는다", () => {
    authState.current.user = null;
    render(<SiteHeader />);
    expect(
      screen.queryByRole("link", { name: "관리자" }),
    ).not.toBeInTheDocument();
  });
});
