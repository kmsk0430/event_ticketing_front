"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isAdminRole } from "@/features/auth/redirect";
import { useAuthStore } from "@/stores/auth-store";

/**
 * 관리자 화면 노출을 막는 UX 가드. 접근 통제의 최종선은 서버 권한 검사이며,
 * 이 컴포넌트는 비관리자가 관리자 화면을 보지 않게 하는 역할만 맡는다.
 *
 * 사용자 정보(role)는 로그인·세션 복구 후 비동기로 채워지므로,
 * user가 아직 없으면 판정하지 않고 확인 중 상태를 유지한다.
 */
export function AdminGuard({ children }: { children: ReactNode }) {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const pathname = usePathname();

  const isAdmin = isAdminRole(user?.role);

  useEffect(() => {
    if (status === "anonymous") {
      const next = encodeURIComponent(pathname);
      router.replace(`/login?next=${next}`);
      return;
    }
    if (status === "authenticated" && user && !isAdmin) {
      router.replace("/");
    }
  }, [isAdmin, pathname, router, status, user]);

  if (status !== "authenticated" || !user || !isAdmin) {
    return (
      <main className="mx-auto w-full max-w-5xl px-6 py-20 text-sm text-zinc-500">
        관리자 권한을 확인하고 있습니다.
      </main>
    );
  }

  return children;
}
