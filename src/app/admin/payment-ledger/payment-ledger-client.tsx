"use client";

import { useState } from "react";
import { getAdminErrorMessage } from "@/shared/api/error-message";
import {
  usePaymentLedgerEntries,
  usePaymentReconciliation,
} from "@/features/payment-ledger/queries";
import type {
  PaymentLedgerEntryType,
  PaymentReconciliation,
} from "@/features/payment-ledger/types";

export function PaymentLedgerClient() {
  const [entryType, setEntryType] = useState<
    PaymentLedgerEntryType | undefined
  >();
  const [page, setPage] = useState(0);
  const query = usePaymentLedgerEntries(entryType, page);
  const reconciliation = usePaymentReconciliation();
  const result = query.data;

  return (
    <main>
      <h1 className="text-xl font-semibold text-zinc-950">결제 원장</h1>
      <p className="mt-2 text-sm text-zinc-500">
        승인과 환불 확정 시점에 생성된 변경 불가능한 금액 기록입니다.
      </p>

      <label className="mt-6 block max-w-xs text-sm font-bold text-zinc-900">
        원장 유형
        <select
          value={entryType ?? ""}
          onChange={(event) => {
            setEntryType(
              (event.target.value || undefined) as
                | PaymentLedgerEntryType
                | undefined,
            );
            setPage(0);
          }}
          className="mt-2 block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">전체</option>
          <option value="APPROVAL">승인</option>
          <option value="REFUND">환불</option>
        </select>
      </label>

      {query.isPending ? (
        <p className="mt-6 text-sm text-zinc-500">원장을 불러오는 중…</p>
      ) : query.isError ? (
        <p className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {getAdminErrorMessage(query.error)}
        </p>
      ) : result?.content.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
          기록된 원장이 없습니다.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          {/* 본문 폭(약 776px)에 맞춘 4열. 최소 폭을 두지 않고 식별자·수단·사유를 두 줄 셀로 묶어 가로 스크롤을 없앤다. */}
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs text-zinc-500">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">시각</th>
                <th className="px-4 py-3">금액</th>
                <th className="px-4 py-3">결제 · 예약</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">
                  PG 대사
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {result?.content.map((entry) => (
                <tr key={entry.id} className="align-top">
                  <td
                    className="px-4 py-3 whitespace-nowrap text-zinc-600"
                    title={formatDateTime(entry.createdAt)}
                  >
                    {formatDate(entry.createdAt)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`mr-2 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${
                        entry.entryType === "APPROVAL"
                          ? "bg-indigo-50 text-indigo-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {entry.entryType === "APPROVAL" ? "승인" : "환불"}
                    </span>
                    <span
                      className={`font-bold tabular-nums ${entry.entryType === "APPROVAL" ? "text-indigo-600" : "text-rose-600"}`}
                    >
                      {entry.entryType === "APPROVAL" ? "+" : "−"}
                      {entry.amount.toLocaleString("ko-KR")}원
                    </span>
                  </td>
                  <td className="min-w-0 px-4 py-3">
                    <p className="font-semibold text-zinc-900">
                      결제 #{entry.paymentId} · 예약 #{entry.reservationId}
                    </p>
                    <p className="mt-0.5 hidden text-xs text-zinc-500 md:block">
                      {entry.provider} · {entry.method ?? "수단 미확인"}
                      {entry.cancellationType
                        ? ` · ${cancellationLabel(entry.cancellationType)}`
                        : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      disabled={reconciliation.isPending}
                      onClick={() => reconciliation.mutate(entry.paymentId)}
                      className="rounded-lg border border-indigo-200 px-2.5 py-1 text-xs font-bold text-indigo-700 disabled:opacity-40"
                    >
                      {reconciliation.isPending &&
                      reconciliation.variables === entry.paymentId
                        ? "조회 중…"
                        : "대사"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {reconciliation.isError ? (
        <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {getAdminErrorMessage(reconciliation.error)}
        </p>
      ) : null}
      {reconciliation.data ? (
        <ReconciliationPanel result={reconciliation.data} />
      ) : null}

      <div className="mt-4 flex items-center justify-between text-sm text-zinc-500">
        <span>총 {result?.totalElements ?? 0}건</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((value) => value - 1)}
            className={buttonClass}
          >
            이전
          </button>
          <button
            type="button"
            disabled={!result?.hasNext}
            onClick={() => setPage((value) => value + 1)}
            className={buttonClass}
          >
            다음
          </button>
        </div>
      </div>
    </main>
  );
}

function ReconciliationPanel({ result }: { result: PaymentReconciliation }) {
  const comparison = result.comparison;
  const matched = result.lookupOutcome === "FOUND" && comparison?.matched;

  return (
    <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-zinc-950">
            결제 #{result.payment.paymentId} PG 대사
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            조회 전용이며 결제나 예약 상태를 변경하지 않습니다.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${matched ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}
        >
          {reconciliationLabel(result)}
        </span>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Snapshot
          title="로컬 DB"
          status={result.payment.status}
          orderId={result.payment.orderId}
          amount={result.payment.amount}
          method={result.payment.method}
        />
        <Snapshot
          title="Toss"
          status={result.gateway?.status ?? "확인 불가"}
          orderId={result.gateway?.orderId ?? "-"}
          amount={result.gateway?.amount ?? null}
          method={result.gateway?.method ?? null}
        />
      </div>

      {comparison ? (
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <MatchBadge label="결제키" matches={comparison.paymentKeyMatches} />
          <MatchBadge label="주문번호" matches={comparison.orderIdMatches} />
          <MatchBadge label="금액" matches={comparison.amountMatches} />
          <MatchBadge label="결제수단" matches={comparison.methodMatches} />
          <MatchBadge label="상태" matches={comparison.statusMatches} />
        </div>
      ) : null}
    </section>
  );
}

function Snapshot({
  title,
  status,
  orderId,
  amount,
  method,
}: {
  title: string;
  status: string;
  orderId: string;
  amount: number | null;
  method: string | null;
}) {
  return (
    <article className="rounded-lg bg-zinc-50 p-4 text-sm">
      <h3 className="font-bold text-zinc-900">{title}</h3>
      <dl className="mt-3 grid grid-cols-[80px_1fr] gap-y-2 text-zinc-600">
        <dt>상태</dt>
        <dd className="font-semibold text-zinc-900">{status}</dd>
        <dt>주문번호</dt>
        <dd className="break-all">{orderId}</dd>
        <dt>금액</dt>
        <dd>{amount == null ? "-" : `${amount.toLocaleString("ko-KR")}원`}</dd>
        <dt>결제수단</dt>
        <dd>{method ?? "-"}</dd>
      </dl>
    </article>
  );
}

function MatchBadge({ label, matches }: { label: string; matches: boolean }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 font-bold ${matches ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}
    >
      {label} {matches ? "일치" : "불일치"}
    </span>
  );
}

function reconciliationLabel(result: PaymentReconciliation) {
  if (result.lookupOutcome === "LOOKUP_UNCERTAIN") return "PG 조회 실패";
  if (result.lookupOutcome === "PAYMENT_KEY_MISSING") return "결제키 없음";
  if (result.lookupOutcome === "NOT_FOUND") return "PG 결제 없음";
  return result.comparison?.matched ? "일치" : "불일치";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date(value));
}
function cancellationLabel(
  value: "USER_REFUND" | "FULFILLMENT_COMPENSATION" | null,
) {
  if (value === "USER_REFUND") return "사용자 환불";
  if (value === "FULFILLMENT_COMPENSATION") return "확정 실패 보상";
  return "-";
}
const buttonClass =
  "rounded-lg border border-zinc-200 bg-white px-3 py-1.5 disabled:opacity-40";
