"use client";

import { useState } from "react";
import { useSalesSummary } from "@/features/sales/queries";
import type { SalesGroupBy } from "@/features/sales/types";
import { getAdminErrorMessage } from "@/shared/api/error-message";

export function SalesDashboardClient() {
  const initial = monthRange(new Date());
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [groupBy, setGroupBy] = useState<SalesGroupBy>("EVENT");
  const query = useSalesSummary(from, to, groupBy);
  const summary = query.data;

  return (
    <main>
      <h1 className="text-xl font-semibold text-zinc-950">매출 대시보드</h1>
      <p className="mt-2 text-sm text-zinc-500">
        승인 원장은 더하고 환불 원장은 빼서 실제 순매출을 계산합니다.
      </p>

      <div className="mt-6 grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:grid-cols-3">
        <DateInput label="시작일" value={from} onChange={setFrom} />
        <DateInput label="종료일" value={to} onChange={setTo} />
        <label className="text-xs font-bold text-zinc-600">
          집계 기준
          <select
            value={groupBy}
            onChange={(event) => setGroupBy(event.target.value as SalesGroupBy)}
            className={inputClass}
          >
            <option value="EVENT">이벤트</option>
            <option value="SCHEDULE">회차</option>
            <option value="PAYMENT_METHOD">결제 수단</option>
          </select>
        </label>
      </div>

      {query.isError ? (
        <ErrorMessage message={getAdminErrorMessage(query.error)} />
      ) : null}

      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <Metric
          label="승인액"
          value={summary?.approvalAmount}
          count={summary?.approvalCount}
          color="text-indigo-600"
        />
        <Metric
          label="환불액"
          value={summary?.refundAmount}
          count={summary?.refundCount}
          color="text-rose-600"
        />
        <Metric
          label="순매출"
          value={summary?.netSales}
          color="text-emerald-600"
        />
      </section>

      <section className="mt-7">
        <h2 className="text-sm font-bold text-zinc-900">
          {groupLabel(groupBy)}별 매출
        </h2>
        {query.isPending ? (
          <p className="mt-3 text-sm text-zinc-500">집계 중…</p>
        ) : summary?.breakdowns.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
            해당 기간의 원장이 없습니다.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
            {/* 최소 폭 없이 본문 폭에 맞춘다. 건수는 구분 열 둘째 줄로 내려 열 수를 줄인다. */}
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs text-zinc-500">
                <tr>
                  <th className="px-4 py-3">구분</th>
                  <th className="px-4 py-3 text-right">승인</th>
                  <th className="px-4 py-3 text-right">환불</th>
                  <th className="px-4 py-3 text-right">순매출</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {summary?.breakdowns.map((row) => (
                  <tr key={row.key} className="align-top">
                    <td className="min-w-0 px-4 py-3 font-semibold text-zinc-900">
                      {row.label}
                      <span className="mt-1 block text-xs font-normal text-zinc-500">
                        {row.startsAt
                          ? `${formatDate(row.startsAt)} · 회차 #${row.scheduleId} · `
                          : ""}
                        승인 {row.approvalCount}건 · 환불 {row.refundCount}건
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap text-indigo-600 tabular-nums">
                      {money(row.approvalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap text-rose-600 tabular-nums">
                      {money(row.refundAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold whitespace-nowrap text-emerald-600 tabular-nums">
                      {money(row.netSales)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function Metric({
  label,
  value,
  count,
  color,
}: {
  label: string;
  value?: number;
  count?: number;
  color: string;
}) {
  return (
    <article className="rounded-xl border border-zinc-200 bg-white p-5">
      <p className="text-xs font-bold text-zinc-500">{label}</p>
      <p className={`mt-2 text-2xl font-black ${color}`}>
        {value == null ? "-" : money(value)}
      </p>
      {count != null ? (
        <p className="mt-1 text-xs text-zinc-400">
          {count.toLocaleString("ko-KR")}건
        </p>
      ) : null}
    </article>
  );
}
function DateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="text-xs font-bold text-zinc-600">
      {label}
      <input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      />
    </label>
  );
}
function ErrorMessage({ message }: { message: string }) {
  return (
    <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
      {message}
    </p>
  );
}
function monthRange(date: Date) {
  return {
    from: localDate(new Date(date.getFullYear(), date.getMonth(), 1)),
    to: localDate(new Date(date.getFullYear(), date.getMonth() + 1, 0)),
  };
}
function localDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function money(value: number) {
  return `${value.toLocaleString("ko-KR")}원`;
}
function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
function groupLabel(value: SalesGroupBy) {
  return value === "EVENT"
    ? "이벤트"
    : value === "SCHEDULE"
      ? "회차"
      : "결제 수단";
}
const inputClass =
  "mt-1 block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500";
