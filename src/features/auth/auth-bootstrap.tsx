"use client";

import { useEffect, type ReactNode } from "react";
import { restoreSession } from "@/features/auth/auth-session";

export function AuthBootstrap({ children }: { children: ReactNode }) {
  useEffect(() => {
    void restoreSession();
  }, []);

  return children;
}
