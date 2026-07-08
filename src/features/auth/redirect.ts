export const DEFAULT_AUTH_REDIRECT = "/events";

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
