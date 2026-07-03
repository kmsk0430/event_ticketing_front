"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { SeatSelectionProvider } from "@/providers/seat-selection-provider";
import { AuthBootstrap } from "@/features/auth/auth-bootstrap";

// 개발 환경에서 백엔드 없이 화면을 확인할 수 있게 MSW 목업을 켠다.
// 실제 백엔드를 쓰려면 NEXT_PUBLIC_API_MOCKING=disabled 로 끈다.
const mockingEnabled =
  process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_API_MOCKING !== "disabled";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  // 목업이 켜져 있으면 워커가 준비된 뒤에 children을 렌더(첫 요청이 가로채지도록).
  const [mocksReady, setMocksReady] = useState(!mockingEnabled);

  useEffect(() => {
    if (!mockingEnabled) return;
    let active = true;
    import("@/mocks/browser").then(async ({ worker }) => {
      await worker.start({ onUnhandledRequest: "bypass" });
      if (active) setMocksReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!mocksReady) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthBootstrap>
        <SeatSelectionProvider>{children}</SeatSelectionProvider>
      </AuthBootstrap>
    </QueryClientProvider>
  );
}
