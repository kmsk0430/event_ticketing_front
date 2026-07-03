"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";

export function AuthGuard({ children }: { children: ReactNode }) {
  const status = useAuthStore((state) => state.status);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous") {
      const next = encodeURIComponent(pathname);
      router.replace(`/login?next=${next}`);
    }
  }, [pathname, router, status]);

  if (status !== "authenticated") {
    return (
      <main className="mx-auto w-full max-w-5xl px-6 py-20 text-sm text-zinc-500">
        로그인 상태를 확인하고 있습니다.
      </main>
    );
  }

  return children;
}
