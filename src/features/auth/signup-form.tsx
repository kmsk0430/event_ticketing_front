"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { forwardRef, type InputHTMLAttributes } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { login, signup } from "@/features/auth/api";
import { safeAuthRedirect, withNext } from "@/features/auth/redirect";
import { useAuthStore } from "@/stores/auth-store";
import { getErrorMessage } from "@/shared/api/error-message";

const signupSchema = z.object({
  loginId: z.string().trim().min(1, "아이디를 입력하세요."),
  password: z.string().min(4, "비밀번호는 4자 이상 입력하세요."),
  name: z.string().trim().min(1, "이름을 입력하세요."),
  phoneNumber: z.string().trim().min(1, "전화번호를 입력하세요."),
});

type SignupFormValues = z.infer<typeof signupSchema>;

export function SignupForm({ next }: { next: string }) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      loginId: "",
      password: "",
      name: "",
      phoneNumber: "",
    },
  });

  const signupMutation = useMutation({
    mutationFn: async (values: SignupFormValues) => {
      await signup(values);
      return login({
        loginId: values.loginId,
        password: values.password,
        rememberMe: false,
      });
    },
    onSuccess: ({ accessToken }) => {
      useAuthStore.getState().setAuth(accessToken);
      router.replace(safeAuthRedirect(next));
    },
  });

  const submit = handleSubmit((values) => signupMutation.mutate(values));
  const error = signupMutation.error;

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <TextField
        label="아이디"
        autoComplete="username"
        error={errors.loginId?.message}
        {...register("loginId")}
      />
      <TextField
        label="비밀번호"
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <TextField
        label="이름"
        autoComplete="name"
        error={errors.name?.message}
        {...register("name")}
      />
      <TextField
        label="전화번호"
        autoComplete="tel"
        error={errors.phoneNumber?.message}
        {...register("phoneNumber")}
      />

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 px-3.5 py-3 text-sm text-rose-700"
        >
          {getErrorMessage(error, {
            fallback:
              "회원가입 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.",
          })}
        </p>
      )}

      <button
        type="submit"
        disabled={signupMutation.isPending}
        className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {signupMutation.isPending ? "가입 중..." : "회원가입"}
      </button>

      <p className="text-center text-sm text-zinc-500">
        이미 계정이 있나요?{" "}
        <Link
          href={withNext("/login", next)}
          className="font-semibold text-indigo-600"
        >
          로그인
        </Link>
      </p>
    </form>
  );
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  function TextField({ label, error, ...props }, ref) {
    return (
      <label className="block">
        <span className="text-sm font-semibold text-zinc-700">{label}</span>
        <input
          {...props}
          ref={ref}
          className="mt-1.5 w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
        />
        {error && (
          <span className="mt-1 block text-xs text-rose-600">{error}</span>
        )}
      </label>
    );
  },
);
