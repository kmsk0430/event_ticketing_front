// 결제 수단 표시 로직. 목록(PaymentSummary)과 상세/승인 화면(PaymentResponse)이 공통으로 쓴다.
// 백엔드가 카드사 코드를 표시명으로 매핑해 cardIssuerName을 내려주므로, 프론트는 표시만 담당한다.

// 라벨 생성에 필요한 최소 필드. PaymentSummary와 PaymentResponse가 구조적으로 이 형태를 만족한다.
export type PaymentMethodFields = {
  method: string | null;
  cardIssuerName: string | null;
  cardIssuerCode: string | null;
  cardType: string | null;
  easyPayProvider: string | null;
};

// 결제 수단을 한 줄 라벨로 만든다. method가 없으면(구 데이터/미수집) null을 반환해 호출부가 표시를 생략한다.
export function formatPaymentMethodLabel(
  fields: PaymentMethodFields,
): string | null {
  const { method } = fields;
  if (!method) return null;

  if (method === "카드") {
    const issuer = fields.cardIssuerName ?? fields.cardIssuerCode;
    const detail = [issuer, fields.cardType].filter(Boolean).join(" ");
    return detail ? `${method} · ${detail}` : method;
  }

  if (method === "간편결제") {
    return fields.easyPayProvider
      ? `${method} · ${fields.easyPayProvider}`
      : method;
  }

  return method;
}

// 할부 개월수 표시. 0 또는 null(일시불 결제/무카드)이면 "일시불".
export function formatInstallment(months: number | null): string {
  return months && months > 0 ? `${months}개월` : "일시불";
}
