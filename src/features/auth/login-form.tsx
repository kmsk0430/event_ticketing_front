"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useAuth } from "@/features/auth/use-auth";
import { resolveAuthRedirect, withNext } from "@/features/auth/redirect";
import { getErrorMessage } from "@/shared/api/error-message";

const loginSchema = z.object({
  loginId: z.string().trim().min(1, "아이디를 입력하세요."),
  password: z.string().min(1, "비밀번호를 입력하세요."),
  rememberMe: z.boolean(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const { login, loginError, isLoggingIn, isAuthenticated, user } = useAuth();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { loginId: "", password: "", rememberMe: false },
  });

  useEffect(() => {
    if (isAuthenticated) router.replace(resolveAuthRedirect(next, user?.role));
  }, [isAuthenticated, next, router, user?.role]);

  const submit = handleSubmit(async (values) => {
    try {
      const signedIn = await login(values);
      router.replace(resolveAuthRedirect(next, signedIn?.role));
    } catch {
      // useMutation의 loginError를 폼 안에 표시한다.
    }
  });

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <label className="block">
        <span className="text-sm font-semibold text-zinc-700">아이디</span>
        <input
          {...register("loginId")}
          autoComplete="username"
          className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
        />
        {errors.loginId && (
          <span className="mt-1 block text-xs text-rose-600">
            {errors.loginId.message}
          </span>
        )}
      </label>

      <label className="block">
        <span className="text-sm font-semibold text-zinc-700">비밀번호</span>
        <input
          {...register("password")}
          type="password"
          autoComplete="current-password"
          className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
        />
        {errors.password && (
          <span className="mt-1 block text-xs text-rose-600">
            {errors.password.message}
          </span>
        )}
      </label>

      <label className="flex items-center gap-2 text-sm text-zinc-600">
        <input
          {...register("rememberMe")}
          type="checkbox"
          className="h-4 w-4 rounded border-zinc-300 text-indigo-600"
        />
        로그인 상태 유지
      </label>

      {loginError && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 px-3.5 py-3 text-sm text-rose-700"
        >
          {getErrorMessage(loginError, {
            byStatus: { 401: "아이디 또는 비밀번호가 올바르지 않습니다." },
            fallback: "로그인 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.",
          })}
        </p>
      )}

      <button
        type="submit"
        disabled={isLoggingIn}
        className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoggingIn ? "로그인 중…" : "로그인"}
      </button>

      <p className="text-center text-sm text-zinc-500">
        처음이신가요?{" "}
        <Link
          href={withNext("/signup", next)}
          className="font-semibold text-indigo-600"
        >
          회원가입
        </Link>
      </p>
    </form>
  );
}
