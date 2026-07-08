"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/use-auth";

export function SiteHeader() {
  const router = useRouter();
  const { isAuthenticated, isLoggingOut, logout, status } = useAuth();

  async function handleLogout() {
    try {
      await logout();
    } finally {
      router.replace("/login");
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-5">
        <Link
          href="/events"
          className="text-base font-extrabold tracking-tight text-zinc-900"
        >
          EVENT<span className="text-indigo-600">TICKETING</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm text-zinc-500">
          <Link href="/events" className="hover:text-zinc-900">
            이벤트
          </Link>
          {status !== "loading" && status !== "idle" && (
            <>
              {isAuthenticated ? (
                <>
                  <Link
                    href="/me/reservations"
                    className="hover:text-zinc-900"
                  >
                    내 예약
                  </Link>
                  <Link href="/me/payments" className="hover:text-zinc-900">
                    내 결제
                  </Link>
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
