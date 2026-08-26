import type { ReactNode } from "react";
import Link from "next/link";
import { AdminGuard } from "@/features/auth/admin-guard";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminGuard>
      <div className="mx-auto flex w-full max-w-6xl gap-8 px-6 py-10">
        <aside className="w-44 shrink-0">
          <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-zinc-400">
            Admin
          </p>
          <nav className="flex flex-col gap-2 text-sm">
            <Link href="/admin" className="text-zinc-700 hover:text-zinc-950">
              대시보드
            </Link>
            <Link
              href="/admin/catalog"
              className="text-zinc-700 hover:text-zinc-950"
            >
              상품 관리
            </Link>
            <Link
              href="/admin/schedules"
              className="text-zinc-700 hover:text-zinc-950"
            >
              좌석 가격 관리
            </Link>
            <Link
              href="/admin/payment-ledger"
              className="text-zinc-700 hover:text-zinc-950"
            >
              결제 원장
            </Link>
            <Link
              href="/admin/sales"
              className="text-zinc-700 hover:text-zinc-950"
            >
              매출 대시보드
            </Link>
          </nav>
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminGuard>
  );
}
