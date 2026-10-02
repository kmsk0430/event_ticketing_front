"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const ADMIN_MENU = [
  {
    href: "/admin",
    label: "대시보드",
    desc: "이번 달 매출, 확인이 필요한 결제, 최근 원장을 한눈에 봅니다.",
  },
  {
    href: "/admin/catalog",
    label: "상품 관리",
    desc: "공연장·좌석·이벤트·회차를 만들고 비활성화합니다.",
  },
  {
    href: "/admin/schedules",
    label: "좌석 가격 관리",
    desc: "회차별 좌석 가격을 구역 또는 좌석 단위로 바꿉니다.",
  },
  {
    href: "/admin/payment-ledger",
    label: "결제 원장",
    desc: "승인·환불 원장을 조회하고 PG와 대사합니다.",
  },
  {
    href: "/admin/sales",
    label: "매출 대시보드",
    desc: "기간·이벤트·회차·결제 수단별 순매출을 집계합니다.",
  },
] as const;

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="관리자 메뉴" className="flex flex-col gap-1 text-sm">
      {ADMIN_MENU.map((item) => {
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-3 py-2 ${
              active
                ? "bg-indigo-50 font-bold text-indigo-700"
                : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
