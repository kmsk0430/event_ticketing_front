import { describe, expect, it } from "vitest";
import { DEFAULT_AUTH_REDIRECT, safeAuthRedirect, withNext } from "./redirect";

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
});
