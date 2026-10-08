import { expect, test } from "@playwright/test";
import {
  holdSelectedSeat,
  login,
  openFirstEventAndSelectSeat,
} from "./helpers";

test("이벤트에서 좌석을 선점하고 HOLD 예약을 취소한다", async ({ page }) => {
  await login(page);
  const { eventTitle } = await openFirstEventAndSelectSeat(page);
  await holdSelectedSeat(page);

  await page.goto("/me/reservations");
  const reservation = page.getByRole("listitem").first();
  await expect(reservation).toContainText(eventTitle);
  await expect(reservation).toContainText("선점 중");
  await reservation.getByRole("button", { name: "취소" }).click();
  await reservation.getByRole("button", { name: "선점 취소 확정" }).click();
  await expect(reservation).toContainText("취소됨");
});

test("좌석 선점부터 결제 승인, 예약 확인과 환불까지 이어진다", async ({
  page,
}) => {
  await login(page);
  const { eventTitle } = await openFirstEventAndSelectSeat(page);
  const reservationId = await holdSelectedSeat(page);

  await page.getByRole("button", { name: "결제 준비" }).click();
  const paymentInfo = page
    .getByRole("heading", { name: "결제 정보" })
    .locator("..");
  const orderId = (
    await paymentInfo
      .locator("dt", { hasText: "주문번호" })
      .locator("xpath=following-sibling::dd[1]")
      .innerText()
  ).trim();
  const amountText = await paymentInfo
    .locator("dt", { hasText: "금액" })
    .locator("xpath=following-sibling::dd[1]")
    .innerText();
  const amount = Number(amountText.replace(/[^0-9]/g, ""));
  expect(orderId).toContain(`reservation-${reservationId}`);
  expect(amount).toBeGreaterThan(0);

  await page.goto(
    `/payments/toss/success?paymentKey=e2e-${reservationId}-${Date.now()}&orderId=${encodeURIComponent(orderId)}&amount=${amount}`,
  );
  await expect(page.getByText("결제가 완료되었습니다.")).toBeVisible();
  await expect(page.getByText(`예약 #${reservationId}`)).toBeVisible();

  await page.goto("/me/reservations");
  const reservation = page
    .getByRole("listitem")
    .filter({ hasText: eventTitle })
    .first();
  await expect(reservation).toContainText("예약 완료");
  await page.goto("/me/payments");
  const payment = page
    .getByRole("listitem")
    .filter({ hasText: eventTitle })
    .first();
  await expect(payment).toContainText("결제 완료");
  await payment.getByRole("button", { name: "환불" }).click();
  await payment.getByRole("button", { name: "환불 확정" }).click();
  await expect(payment).toContainText("환불됨");
  await page.goto("/me/reservations");
  await expect(
    page.getByRole("listitem").filter({ hasText: eventTitle }).first(),
  ).toContainText("환불됨");
});
