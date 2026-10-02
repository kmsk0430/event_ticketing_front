import Link from "next/link";
import { PageContainer } from "@/shared/ui/page-container";

export default function Home() {
  return (
    <PageContainer
      as="main"
      className="flex min-h-[70vh] flex-col justify-center py-20"
    >
      <p className="mb-3 text-sm font-semibold text-indigo-600">Frontend</p>
      <h1 className="text-4xl font-bold tracking-tight text-zinc-900">
        Event Ticketing
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-zinc-600">
        이벤트 조회부터 좌석 선점, 예약, Toss 결제까지 연결하는 프런트엔드
        프로젝트입니다.
      </p>
      <Link
        href="/events"
        className="mt-8 inline-flex w-fit items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-700"
      >
        이벤트 보러 가기 →
      </Link>
    </PageContainer>
  );
}
