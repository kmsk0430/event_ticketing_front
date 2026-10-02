import Link from "next/link";
import { PageContainer } from "@/shared/ui/page-container";

export default async function TossFailPage({
  searchParams,
}: {
  searchParams: Promise<{
    code?: string | string[];
    message?: string | string[];
    orderId?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const code = toSingleValue(params.code);
  const message = toSingleValue(params.message);
  const orderId = toSingleValue(params.orderId);

  return (
    <PageContainer as="main" className="py-16">
      <div className="mx-auto w-full max-w-xl">
        <section className="rounded-xl border border-rose-200 bg-white p-6">
          <p className="text-sm font-semibold text-rose-600">Toss Payments</p>
          <h1 className="mt-2 text-2xl font-bold text-zinc-900">결제 실패</h1>
          <div className="mt-5 rounded-lg bg-rose-50 p-4 text-sm text-rose-700">
            <p className="font-bold text-rose-950">
              {message || "결제가 완료되지 않았습니다."}
            </p>
            {code ? <p className="mt-2">오류 코드: {code}</p> : null}
            {orderId ? <p className="mt-1">주문번호: {orderId}</p> : null}
          </div>
          <Link
            href="/events"
            className="mt-5 inline-flex rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-bold text-zinc-700 hover:bg-zinc-50"
          >
            이벤트로 돌아가기
          </Link>
        </section>
      </div>
    </PageContainer>
  );
}

function toSingleValue(value: string | string[] | undefined) {
  return typeof value === "string" ? value : "";
}
