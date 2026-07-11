import { describe, expect, it } from "vitest";
import { formatInstallment, formatPaymentMethodLabel } from "./format";

const base = {
  method: null,
  cardIssuerName: null,
  cardIssuerCode: null,
  cardType: null,
  easyPayProvider: null,
};

describe("formatPaymentMethodLabel", () => {
  it("returns null when method is absent", () => {
    expect(formatPaymentMethodLabel(base)).toBeNull();
  });

  it("shows card issuer name and card type for card payments", () => {
    expect(
      formatPaymentMethodLabel({
        ...base,
        method: "카드",
        cardIssuerName: "현대카드",
        cardType: "신용",
      }),
    ).toBe("카드 · 현대카드 신용");
  });

  it("falls back to issuer code when name is missing", () => {
    expect(
      formatPaymentMethodLabel({
        ...base,
        method: "카드",
        cardIssuerCode: "61",
      }),
    ).toBe("카드 · 61");
  });

  it("shows only method when card has no issuer or type", () => {
    expect(formatPaymentMethodLabel({ ...base, method: "카드" })).toBe("카드");
  });

  it("shows the easy pay provider", () => {
    expect(
      formatPaymentMethodLabel({
        ...base,
        method: "간편결제",
        easyPayProvider: "토스페이",
      }),
    ).toBe("간편결제 · 토스페이");
  });

  it("returns other methods as-is", () => {
    expect(formatPaymentMethodLabel({ ...base, method: "계좌이체" })).toBe(
      "계좌이체",
    );
  });
});

describe("formatInstallment", () => {
  it("treats 0 and null as lump sum", () => {
    expect(formatInstallment(0)).toBe("일시불");
    expect(formatInstallment(null)).toBe("일시불");
  });

  it("formats month counts", () => {
    expect(formatInstallment(3)).toBe("3개월");
  });
});
