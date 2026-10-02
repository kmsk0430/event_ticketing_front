import type { MemberRole } from "@/features/auth/types";

export const DEFAULT_AUTH_REDIRECT = "/events";
export const ADMIN_HOME = "/admin";

export function isAdminRole(role: MemberRole | null | undefined) {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export function safeAuthRedirect(next: string | null | undefined) {
  if (!next) return DEFAULT_AUTH_REDIRECT;
  return next.startsWith("/") && !next.startsWith("//")
    ? next
    : DEFAULT_AUTH_REDIRECT;
}

export function withNext(path: string, next: string | null | undefined) {
  const destination = safeAuthRedirect(next);
  if (destination === DEFAULT_AUTH_REDIRECT) return path;

  return `${path}?next=${encodeURIComponent(destination)}`;
}

/**
 * 로그인 뒤 이동할 경로. 명시된 next가 있으면 그대로 가고, 없을 때(기본 /events)만
 * 관리자 계정은 /admin으로 보낸다. 보호 화면에서 튕겨 온 관리자가 원래 가려던 곳을 잃지 않게 한다.
 */
export function resolveAuthRedirect(
  next: string | null | undefined,
  role: MemberRole | null | undefined,
) {
  const destination = safeAuthRedirect(next);
  if (destination === DEFAULT_AUTH_REDIRECT && isAdminRole(role)) {
    return ADMIN_HOME;
  }
  return destination;
}
