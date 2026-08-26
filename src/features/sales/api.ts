import { authedClient } from "@/shared/api/authed-client";
import type { SalesGroupBy, SalesSummary } from "./types";

export function getSalesSummary(params: {
  from: string;
  to: string;
  groupBy: SalesGroupBy;
}): Promise<SalesSummary> {
  const searchParams = new URLSearchParams(params);
  return authedClient<SalesSummary>(
    `/admin/sales-summary?${searchParams.toString()}`,
  );
}
