import { TossSuccessClient } from "./success-client";

export default async function TossSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{
    paymentKey?: string | string[];
    orderId?: string | string[];
    amount?: string | string[];
  }>;
}) {
  const params = await searchParams;

  return (
    <TossSuccessClient
      paymentKey={toSingleValue(params.paymentKey)}
      orderId={toSingleValue(params.orderId)}
      amount={Number(toSingleValue(params.amount))}
    />
  );
}

function toSingleValue(value: string | string[] | undefined) {
  return typeof value === "string" ? value : "";
}
