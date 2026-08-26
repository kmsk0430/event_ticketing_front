export type SalesGroupBy = "EVENT" | "SCHEDULE" | "PAYMENT_METHOD";

export type SalesBreakdown = {
  key: string;
  label: string;
  eventId: number | null;
  scheduleId: number | null;
  startsAt: string | null;
  provider: string | null;
  paymentMethod: string | null;
  approvalAmount: number;
  refundAmount: number;
  netSales: number;
  approvalCount: number;
  refundCount: number;
};

export type SalesSummary = {
  from: string;
  to: string;
  groupBy: SalesGroupBy;
  approvalAmount: number;
  refundAmount: number;
  netSales: number;
  approvalCount: number;
  refundCount: number;
  breakdowns: SalesBreakdown[];
};
