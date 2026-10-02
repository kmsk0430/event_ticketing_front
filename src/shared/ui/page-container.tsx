import type { ReactNode } from "react";

// 헤더와 모든 페이지가 같은 가로 폭·여백을 쓰게 하는 단일 컨테이너.
// 읽기 폭이 좁아야 하는 화면(로그인·결제 등)은 이 안에서 한 번 더 max-w-*로 제한한다.
export const PAGE_CONTAINER_CLASS = "mx-auto w-full max-w-5xl px-5";

export function PageContainer({
  as: Tag = "div",
  className = "",
  children,
}: {
  as?: "main" | "div" | "section";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag className={`${PAGE_CONTAINER_CLASS} ${className}`.trim()}>
      {children}
    </Tag>
  );
}
