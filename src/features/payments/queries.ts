import { useMutation } from "@tanstack/react-query";
import { confirmTossPayment, readyTossPayment } from "./api";
import type { PaymentConfirmRequest, PaymentReadyRequest } from "./types";

export function useReadyTossPayment() {
  return useMutation({
    mutationFn: (request: PaymentReadyRequest) => readyTossPayment(request),
  });
}

export function useConfirmTossPayment() {
  return useMutation({
    mutationFn: (request: PaymentConfirmRequest) => confirmTossPayment(request),
  });
}
