import { LoginForm } from "@/features/auth/login-form";
import { PageContainer } from "@/shared/ui/page-container";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const nextParam = (await searchParams).next;
  const next = typeof nextParam === "string" ? nextParam : "/events";

  return (
    <PageContainer
      as="main"
      className="flex flex-1 flex-col justify-center py-16"
    >
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold text-indigo-600">회원 로그인</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">
            Event Ticketing
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            예약과 결제를 계속하려면 로그인하세요.
          </p>
          <LoginForm next={next} />
        </div>
      </div>
    </PageContainer>
  );
}
