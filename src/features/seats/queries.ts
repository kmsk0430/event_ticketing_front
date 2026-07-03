import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import { getSeats } from "./api";

export function useSeats(scheduleId: number | null) {
  return useQuery({
    queryKey: scheduleId == null ? ["seats", "idle"] : queryKeys.seats(scheduleId),
    queryFn: () => getSeats(scheduleId as number),
    enabled: scheduleId != null,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });
}
