import type { ReactNode } from "react";
import { AdminGuard } from "@/features/auth/admin-guard";
import { PAGE_CONTAINER_CLASS } from "@/shared/ui/page-container";
import { AdminNav } from "./admin-nav";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminGuard>
      {/* 헤더와 같은 컨테이너 폭을 써서 좌우 가장자리를 맞춘다. 메뉴는 작은 화면에서 위로, 데스크톱에서는 고정 폭 사이드바로 배치한다. */}
      <div
        className={`${PAGE_CONTAINER_CLASS} flex flex-col gap-6 py-8 md:flex-row md:gap-8`}
      >
        <aside className="w-full shrink-0 md:w-44">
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
