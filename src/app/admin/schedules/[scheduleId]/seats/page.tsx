import { AdminSeatPricePageClient } from "./seat-price-page-client";

export default async function AdminSeatPricePage({
  params,
}: {
  params: Promise<{ scheduleId: string }>;
}) {
  const { scheduleId } = await params;
  return <AdminSeatPricePageClient scheduleId={Number(scheduleId)} />;
}
