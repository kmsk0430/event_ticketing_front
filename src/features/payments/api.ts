import { authedClient } from "@/shared/api/authed-client";
import type {
  PaymentConfirmRequest,
  PaymentReadyRequest,
  PaymentReadyResponse,
  PaymentResponse,
} from "./types";

export function readyTossPayment(
  body: PaymentReadyRequest,
): Promise<PaymentReadyResponse> {
  return authedClient<PaymentReadyResponse>("/payments/toss/ready", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function confirmTossPayment(
  body: PaymentConfirmRequest,
): Promise<PaymentResponse> {
  return authedClient<PaymentResponse>("/payments/toss/confirm", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
