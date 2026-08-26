import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getSalesSummary } from "./api";
import type { SalesGroupBy } from "./types";

export function useSalesSummary(
  from: string,
  to: string,
  groupBy: SalesGroupBy,
) {
  return useQuery({
    queryKey: ["admin", "sales-summary", { from, to, groupBy }],
    queryFn: () => getSalesSummary({ from, to, groupBy }),
    enabled: Boolean(from && to),
    placeholderData: keepPreviousData,
  });
}
