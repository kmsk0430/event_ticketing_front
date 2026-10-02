import type { ReactNode } from "react";
import { AdminGuard } from "@/features/auth/admin-guard";
import { PAGE_CONTAINER_CLASS } from "@/shared/ui/page-container";
import { AdminNav } from "./admin-nav";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminGuard>
      {/* 헤더와 같은 컨테이너 폭을 써서 좌우 가장자리를 맞춘다. 사이드바는 그 안에서 고정 폭. */}
      <div className={`${PAGE_CONTAINER_CLASS} flex gap-8 py-8`}>
        <aside className="w-44 shrink-0">
          <p className="mb-3 px-3 text-xs font-semibold tracking-wide text-zinc-400 uppercase">
            Admin
          </p>
          <AdminNav />
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminGuard>
  );
}
