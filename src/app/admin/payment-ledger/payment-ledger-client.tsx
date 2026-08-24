"use client";

import { useState } from "react";
import { usePaymentLedgerEntries } from "@/features/payment-ledger/queries";
import type { PaymentLedgerEntryType } from "@/features/payment-ledger/types";

export function PaymentLedgerClient() {
  const [entryType, setEntryType] = useState<
    PaymentLedgerEntryType | undefined
  >();
  const [page, setPage] = useState(0);
  const query = usePaymentLedgerEntries(entryType, page);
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
          {query.error.message}
        </p>
      ) : result?.content.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
          기록된 원장이 없습니다.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-zinc-50 text-xs text-zinc-500">
              <tr>
                <th className="px-4 py-3">시각</th>
                <th className="px-4 py-3">유형</th>
                <th className="px-4 py-3">금액</th>
                <th className="px-4 py-3">결제/예약</th>
                <th className="px-4 py-3">결제 수단</th>
                <th className="px-4 py-3">취소 사유</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {result?.content.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 text-zinc-600">
                    {formatDate(entry.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-bold">
                    {entry.entryType === "APPROVAL" ? "승인" : "환불"}
                  </td>
                  <td
                    className={`px-4 py-3 font-bold ${entry.entryType === "APPROVAL" ? "text-indigo-600" : "text-rose-600"}`}
                  >
                    {entry.entryType === "APPROVAL" ? "+" : "−"}
                    {entry.amount.toLocaleString("ko-KR")}원
                  </td>
                  <td className="px-4 py-3 text-zinc-600">
                    결제 #{entry.paymentId}
                    <br />
                    예약 #{entry.reservationId}
                  </td>
                  <td className="px-4 py-3 text-zinc-600">
                    {entry.provider} · {entry.method ?? "미확인"}
                  </td>
                  <td className="px-4 py-3 text-zinc-600">
                    {cancellationLabel(entry.cancellationType)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "short",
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
