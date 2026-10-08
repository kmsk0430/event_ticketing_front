import { useMutation, useQueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/shared/api/query-keys";
import { useUpdateSeatPrice, useUpdateSectionPrice } from "./queries";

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

describe("seat price mutations", () => {
  const invalidateQueries = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useQueryClient).mockReturnValue({
      invalidateQueries,
    } as unknown as ReturnType<typeof useQueryClient>);
  });

  it.each([
    ["section", useUpdateSectionPrice],
    ["seat", useUpdateSeatPrice],
  ])(
    "invalidates the schedule seats after a successful %s update",
    (_, useMutationHook) => {
      const mutation = useMutationHook(10) as unknown as {
        onSuccess: () => void;
      };
      mutation.onSuccess();
      expect(useMutation).toHaveBeenCalled();
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: ["admin", "schedule-seats", 10],
      });
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: queryKeys.seats(10),
      });
    },
  );
});
