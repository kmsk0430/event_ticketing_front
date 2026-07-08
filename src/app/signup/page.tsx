import { SignupForm } from "@/features/auth/signup-form";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const nextParam = (await searchParams).next;
  const next = typeof nextParam === "string" ? nextParam : "/events";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-16">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold text-indigo-600">회원가입</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">
          계정 만들기
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          가입 후 바로 이벤트 예약을 시작할 수 있습니다.
        </p>
        <SignupForm next={next} />
      </div>
    </main>
  );
}
