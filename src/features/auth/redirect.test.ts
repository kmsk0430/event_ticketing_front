import { describe, expect, it } from "vitest";
import {
  ADMIN_HOME,
  DEFAULT_AUTH_REDIRECT,
  isAdminRole,
  resolveAuthRedirect,
  safeAuthRedirect,
  withNext,
} from "./redirect";

describe("auth redirect helpers", () => {
  it("allows internal redirect paths only", () => {
    expect(safeAuthRedirect("/events/1")).toBe("/events/1");
    expect(safeAuthRedirect("/checkout/100")).toBe("/checkout/100");
    expect(safeAuthRedirect("https://example.com")).toBe(DEFAULT_AUTH_REDIRECT);
    expect(safeAuthRedirect("//example.com")).toBe(DEFAULT_AUTH_REDIRECT);
    expect(safeAuthRedirect(null)).toBe(DEFAULT_AUTH_REDIRECT);
  });

  it("preserves a safe next value when linking between auth pages", () => {
    expect(withNext("/signup", "/events/1")).toBe("/signup?next=%2Fevents%2F1");
    expect(withNext("/login", "//example.com")).toBe("/login");
  });

  it("관리자는 명시된 next가 없을 때만 /admin으로 간다", () => {
    expect(resolveAuthRedirect(undefined, "SUPER_ADMIN")).toBe(ADMIN_HOME);
    expect(resolveAuthRedirect("/events", "ADMIN")).toBe(ADMIN_HOME);
    expect(resolveAuthRedirect("/checkout/100", "ADMIN")).toBe("/checkout/100");
    expect(resolveAuthRedirect("https://example.com", "ADMIN")).toBe(
      ADMIN_HOME,
    );
  });

  it("일반 사용자와 역할 미확인은 기존 경로를 유지한다", () => {
    expect(resolveAuthRedirect(undefined, "USER")).toBe(DEFAULT_AUTH_REDIRECT);
    expect(resolveAuthRedirect(undefined, null)).toBe(DEFAULT_AUTH_REDIRECT);
    expect(resolveAuthRedirect("/events/1", "USER")).toBe("/events/1");
  });

  it("isAdminRole은 ADMIN·SUPER_ADMIN만 참이다", () => {
    expect(isAdminRole("ADMIN")).toBe(true);
    expect(isAdminRole("SUPER_ADMIN")).toBe(true);
    expect(isAdminRole("USER")).toBe(false);
    expect(isAdminRole(undefined)).toBe(false);
  });
});
