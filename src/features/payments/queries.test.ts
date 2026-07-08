import { useMutation, useQueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { isSeatsQuery, queryKeys } from "@/shared/api/query-keys";
import { useRefundTossPayment } from "./queries";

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

describe("payment queries", () => {
  it("invalidates payments, reservations, and active seat maps after refund settles", () => {
    const invalidateQueries = vi.fn();
    vi.mocked(useQueryClient).mockReturnValue({
      invalidateQueries,
    } as unknown as ReturnType<typeof useQueryClient>);

    const mutation = useRefundTossPayment() as unknown as {
      onSettled: () => void;
    };

    mutation.onSettled();

    expect(useMutation).toHaveBeenCalled();
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.myPayments(),
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.myReservations(),
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      predicate: isSeatsQuery,
    });
  });
});
