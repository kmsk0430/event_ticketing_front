"use client";

import Link from "next/link";
import {
  useAdminEvents,
  useAdminVenues,
} from "@/features/admin-catalog/queries";
import { usePaymentLedgerEntries } from "@/features/payment-ledger/queries";
import {
  useManualReviews,
  useUnresolvedPaymentFailures,
} from "@/features/payment-recovery/queries";
import { useSalesSummary } from "@/features/sales/queries";
import { getAdminErrorMessage } from "@/shared/api/error-message";
import { ADMIN_MENU } from "./admin-nav";

export function AdminDashboardClient() {
  const range = monthRange(new Date());
  const sales = useSalesSummary(range.from, range.to, "EVENT");
  const manualReviews = useManualReviews(5);
  const failures = useUnresolvedPaymentFailures(5);
  const ledger = usePaymentLedgerEntries(undefined, 0);
  const events = useAdminEvents();
  const venues = useAdminVenues();

  const activeEvents = events.data?.filter((event) => event.active).length;
  const activeVenues = venues.data?.filter((venue) => venue.active).length;
  const needsAttention =
    (manualReviews.data?.totalElements ?? 0) +
    (failures.data?.totalElements ?? 0);

  return (
    <main>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-950">
            관리자 대시보드
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {formatRange(range.from, range.to)} 기준. 확인이 필요한 결제가
            있으면 먼저 처리하세요.
          </p>
        </div>
        {needsAttention > 0 ? (
          <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
            확인 필요 {needsAttention}건
          </span>
        ) : manualReviews.isSuccess && failures.isSuccess ? (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            확인 필요한 결제 없음
          </span>
        ) : null}
      </div>

      <section
        aria-label="요약"
        className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Metric
          label="이번 달 순매출"
          value={sales.data ? money(sales.data.netSales) : undefined}
          sub={
            sales.data
              ? `승인 ${sales.data.approvalCount}건 · 환불 ${sales.data.refundCount}건`
              : undefined
          }
          tone="text-emerald-600"
          href="/admin/sales"
          state={sales}
        />
        <Metric
          label="수동 검토 대기"
          value={countText(manualReviews.data?.totalElements)}
          sub="자동 복구가 멈춘 결제"
          tone={
            manualReviews.data?.totalElements
              ? "text-rose-600"
              : "text-zinc-900"
          }
          href="/admin/payment-ledger"
          state={manualReviews}
        />
        <Metric
          label="미해결 결제 실패"
          value={countText(failures.data?.totalElements)}
          sub="재시도 중이거나 기록만 남은 실패"
          tone={
            failures.data?.totalElements ? "text-amber-600" : "text-zinc-900"
          }
          href="/admin/payment-ledger"
          state={failures}
        />
        <Metric
          label="판매 중인 상품"
          value={activeEvents == null ? undefined : `이벤트 ${activeEvents}`}
          sub={
            activeVenues == null ? undefined : `활성 공연장 ${activeVenues}곳`
          }
          tone="text-indigo-600"
          href="/admin/catalog"
          state={events}
        />
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <SectionTitle
            title="확인이 필요한 결제"
            href="/admin/payment-ledger"
            linkLabel="결제 원장"
          />
          {manualReviews.isError ? (
            <ErrorText error={manualReviews.error} />
          ) : manualReviews.isPending ? (
            <Pending />
          ) : manualReviews.data.content.length === 0 ? (
            <Empty text="수동 검토 대기 결제가 없습니다." />
          ) : (
            <ul className="mt-3 divide-y divide-zinc-100 text-sm">
              {manualReviews.data.content.map((item) => (
                <li
                  key={item.paymentId}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-zinc-900">
                      결제 #{item.paymentId} · 예약 #{item.reservationId}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      {item.orderId}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold text-zinc-900">
                      {money(item.amount)}
                    </p>
                    <p className="text-xs text-rose-600">{item.status}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-5 text-xs font-bold text-zinc-500">
            최근 미해결 실패
          </h3>
          {failures.isError ? (
            <ErrorText error={failures.error} />
          ) : failures.isPending ? (
            <Pending />
          ) : failures.data.content.length === 0 ? (
            <Empty text="미해결 실패 기록이 없습니다." />
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100 text-sm">
              {failures.data.content.map((failure) => (
                <li key={failure.failureId} className="py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 flex-1 truncate font-semibold text-zinc-900">
                      결제 #{failure.paymentId} · {failure.type}
                    </p>
                    <p className="shrink-0 text-xs text-zinc-500">
                      재시도 {failure.retryCount}회 ·{" "}
                      {formatDateTime(failure.createdAt)}
                    </p>
                  </div>
                  {failure.message ? (
                    <p className="mt-0.5 truncate text-xs text-zinc-500">
                      {failure.message}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <SectionTitle
            title="최근 결제 원장"
            href="/admin/payment-ledger"
            linkLabel="전체 보기"
          />
          {ledger.isError ? (
            <ErrorText error={ledger.error} />
          ) : ledger.isPending ? (
            <Pending />
          ) : ledger.data.content.length === 0 ? (
            <Empty text="아직 원장 기록이 없습니다." />
          ) : (
            <ul className="mt-3 divide-y divide-zinc-100 text-sm">
              {ledger.data.content.slice(0, 6).map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                        entry.entryType === "APPROVAL"
                          ? "bg-indigo-50 text-indigo-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {entry.entryType === "APPROVAL" ? "승인" : "환불"}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-zinc-900">
                        결제 #{entry.paymentId} · 예약 #{entry.reservationId}
                      </p>
                      <p className="truncate text-xs text-zinc-500">
                        {formatDateTime(entry.createdAt)}
                        {entry.method ? ` · ${entry.method}` : ""}
                      </p>
                    </div>
                  </div>
                  <p
                    className={`shrink-0 font-semibold ${
                      entry.entryType === "APPROVAL"
                        ? "text-indigo-600"
                        : "text-rose-600"
                    }`}
                  >
                    {entry.entryType === "APPROVAL" ? "+" : "-"}
                    {money(entry.amount)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-bold text-zinc-900">관리 메뉴</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {ADMIN_MENU.filter((item) => item.href !== "/admin").map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-indigo-300 hover:shadow-sm"
            >
              <p className="font-bold text-zinc-900">{item.label}</p>
              <p className="mt-1 text-sm text-zinc-500">{item.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

function Metric({
  label,
  value,
  sub,
  tone,
  href,
  state,
}: {
  label: string;
  value: string | undefined;
  sub: string | undefined;
  tone: string;
  href: string;
  state: { isPending: boolean; isError: boolean; error: unknown };
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-sm"
    >
      <p className="text-xs font-bold text-zinc-500">{label}</p>
      {state.isError ? (
        <p className="mt-2 text-xs text-rose-600">
          {getAdminErrorMessage(state.error)}
        </p>
      ) : (
        <>
          <p className={`mt-2 text-2xl font-black ${tone}`}>
            {state.isPending || value === undefined ? "…" : value}
          </p>
          {sub ? <p className="mt-1 text-xs text-zinc-400">{sub}</p> : null}
        </>
      )}
    </Link>
  );
}

function SectionTitle({
  title,
  href,
  linkLabel,
}: {
  title: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-sm font-bold text-zinc-900">{title}</h2>
      <Link
        href={href}
        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
      >
        {linkLabel} →
      </Link>
    </div>
  );
}

function Pending() {
  return <p className="mt-3 text-sm text-zinc-400">불러오는 중…</p>;
}

function Empty({ text }: { text: string }) {
  return (
    <p className="mt-3 rounded-lg border border-dashed border-zinc-300 p-4 text-center text-sm text-zinc-500">
      {text}
    </p>
  );
}

function ErrorText({ error }: { error: unknown }) {
  return (
    <p className="mt-3 text-sm text-rose-600">{getAdminErrorMessage(error)}</p>
  );
}

function countText(value: number | undefined) {
  return value == null ? undefined : `${value.toLocaleString("ko-KR")}건`;
}

function money(value: number) {
  return `${value.toLocaleString("ko-KR")}원`;
}

function monthRange(date: Date) {
  return {
    from: localDate(new Date(date.getFullYear(), date.getMonth(), 1)),
    to: localDate(new Date(date.getFullYear(), date.getMonth() + 1, 0)),
  };
}

function localDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatRange(from: string, to: string) {
  const [y, m] = from.split("-");
  return `${y}년 ${Number(m)}월 (${from} ~ ${to})`;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
