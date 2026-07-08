import { useMutation, useQueryClient } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/stores/auth-store";
import { useAuth } from "./use-auth";

vi.mock("@tanstack/react-query", async () => {
  const actual = await vi.importActual<typeof import("@tanstack/react-query")>(
    "@tanstack/react-query",
  );

  return {
    ...actual,
    useMutation: vi.fn((options: unknown) => options),
    useQueryClient: vi.fn(),
  };
});

describe("useAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      accessToken: null,
      user: null,
      status: "idle",
    });
  });

  it("clears auth state and query cache after logout settles", () => {
    const clearQueryCache = vi.fn();
    useAuthStore.getState().setAuth("access-token");
    vi.mocked(useQueryClient).mockReturnValue({
      clear: clearQueryCache,
    } as unknown as ReturnType<typeof useQueryClient>);

    renderHook(() => useAuth());
    const logoutMutation = vi.mocked(useMutation).mock.calls.at(-1)?.[0] as {
      onSettled: () => void;
    };

    logoutMutation.onSettled();

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: null,
      status: "anonymous",
    });
    expect(clearQueryCache).toHaveBeenCalledOnce();
  });
});
