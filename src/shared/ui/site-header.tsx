"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { isAdminRole } from "@/features/auth/redirect";
import { useAuth } from "@/features/auth/use-auth";
import { PAGE_CONTAINER_CLASS } from "@/shared/ui/page-container";

export function SiteHeader() {
  const router = useRouter();
  const { isAuthenticated, isLoggingOut, logout, status, user } = useAuth();
  // 관리자 링크는 역할이 확인된 뒤에만 보인다. 접근 통제의 최종선은 서버 권한 검사와 AdminGuard다.
  const showAdminLink = isAuthenticated && isAdminRole(user?.role);

  async function handleLogout() {
    try {
      await logout();
    } finally {
      router.replace("/login");
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div
        className={`${PAGE_CONTAINER_CLASS} flex h-14 items-center justify-between`}
      >
        <Link
          href="/events"
          className="text-base font-extrabold tracking-tight text-zinc-900"
        >
          EVENT<span className="text-indigo-600">TICKETING</span>
        </Link>
        <nav className="flex items-center gap-3 text-xs whitespace-nowrap text-zinc-500 sm:gap-4 sm:text-sm">
          <Link href="/events" className="hover:text-zinc-900">
            이벤트
          </Link>
          {status !== "loading" && status !== "idle" && (
            <>
              {isAuthenticated ? (
                <>
                  <Link href="/me/reservations" className="hover:text-zinc-900">
                    내 예약
                  </Link>
                  <Link href="/me/payments" className="hover:text-zinc-900">
                    내 결제
                  </Link>
                  {showAdminLink ? (
                    <Link
                      href="/admin"
                      className="font-semibold text-indigo-600 hover:text-indigo-800"
                    >
                      관리자
                    </Link>
                  ) : null}
                  <span className="text-zinc-300">·</span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="hover:text-zinc-900 disabled:opacity-50"
                  >
                    {isLoggingOut ? "로그아웃 중…" : "로그아웃"}
                  </button>
                </>
              ) : (
                <>
                  <span className="text-zinc-300">·</span>
                  <Link href="/login" className="hover:text-zinc-900">
                    로그인
                  </Link>
                </>
              )}
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
