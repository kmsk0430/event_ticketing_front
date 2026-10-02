import { useQuery } from "@tanstack/react-query";
import { getManualReviews, getPaymentFailures } from "./api";

export function useManualReviews(size = 5) {
  return useQuery({
    queryKey: ["admin", "payment-recovery", "manual-reviews", { size }],
    queryFn: () => getManualReviews({ size }),
  });
}

export function useUnresolvedPaymentFailures(size = 5) {
  return useQuery({
    queryKey: [
      "admin",
      "payment-recovery",
      "failures",
      { resolved: false, size },
    ],
    queryFn: () => getPaymentFailures({ resolved: false, size }),
  });
}
