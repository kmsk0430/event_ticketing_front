import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// 좌석 rect의 aria-label은 "A 1열 1번 · NORMAL · 10,000원 · 선택 가능" 형태다.
function shortLabel(label: string) {
  return label.split(" · ")[0].trim();
}

function priceOf(label: string) {
  const match = label.match(/(\d[\d,]*)원/);
  if (!match) throw new Error(`No price in seat label: ${label}`);
  return Number(match[1].replaceAll(",", ""));
}

async function openFirstEvent(page: Page) {
  await page.goto("/events");
  const eventLink = page.locator('main a[href^="/events/"]').first();
  await expect(eventLink).toBeVisible();
  const eventTitle = (
    await eventLink.locator("div").first().innerText()
  ).trim();
  await eventLink.click();
  await expect(page.getByRole("heading", { name: eventTitle })).toBeVisible();
  await expect(page.getByRole("img", { name: "좌석 배치도" })).toBeVisible();
  return eventTitle;
}

// 선택 가능 좌석 두 개를 고른다. 선택해도 상태 문구는 바뀌지 않아 인덱스가 안정적이다.
async function selectTwoSeats(page: Page) {
  const available = page.getByRole("button", { name: /선택 가능$/ });
  await expect(available.nth(1)).toBeAttached();
  const first = (await available.nth(0).getAttribute("aria-label")) ?? "";
  const second = (await available.nth(1).getAttribute("aria-label")) ?? "";
  await available.nth(0).dispatchEvent("click");
  await available.nth(1).dispatchEvent("click");
  await expect(available.nth(0)).toHaveAttribute("aria-pressed", "true");
  await expect(available.nth(1)).toHaveAttribute("aria-pressed", "true");
  const total = priceOf(first) + priceOf(second);
  await expect(
    page.getByText(`총 2석 · ${total.toLocaleString("ko-KR")}원`),
  ).toBeVisible();
  return { labels: [shortLabel(first), shortLabel(second)], total, available };
}

async function holdSeats(page: Page) {
  await page.getByRole("button", { name: "좌석 선점" }).click();
  await expect(page).toHaveURL(/\/checkout\/\d+$/);
  const reservationId = Number(page.url().split("/").at(-1));
  expect(reservationId).toBeGreaterThan(0);
  return reservationId;
}

test("좌석 두 개를 골라 개별 해제한 뒤 한 예약으로 선점하고 취소하면 두 좌석이 모두 풀린다", async ({
  page,
}) => {
  await login(page);
  const eventTitle = await openFirstEvent(page);
  const { labels, total, available } = await selectTwoSeats(page);

  // 개별 해제·재선택
  await available.nth(0).dispatchEvent("click");
  await expect(page.getByText(/^총 1석 · /)).toBeVisible();
  await available.nth(0).dispatchEvent("click");
  await expect(
    page.getByText(`총 2석 · ${total.toLocaleString("ko-KR")}원`),
  ).toBeVisible();

  await holdSeats(page);

  await page.goto("/me/reservations");
  const reservation = page
    .getByRole("listitem")
    .filter({ hasText: eventTitle })
    .first();
  await expect(reservation).toContainText("선점 중");
  for (const label of labels) await expect(reservation).toContainText(label);
  await reservation.getByRole("button", { name: "취소" }).click();
  await expect(reservation).toContainText("취소됨");

  // 취소 후 두 좌석이 다시 선택 가능해야 한다.
  await page.goto("/events");
  await openFirstEvent(page);
  for (const label of labels) {
    await expect(
      page.getByRole("button", { name: new RegExp(`^${label} .*선택 가능$`) }),
    ).toBeAttached();
  }
});

test("좌석 두 개를 한 예약으로 선점하고 합계 금액으로 결제·확정·환불한다", async ({
  page,
}) => {
  await login(page);
  const eventTitle = await openFirstEvent(page);
  const { labels, total } = await selectTwoSeats(page);
  const reservationId = await holdSeats(page);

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
  expect(amount).toBe(total);

  await page.goto(
    `/payments/toss/success?paymentKey=e2e-multi-${reservationId}-${Date.now()}&orderId=${encodeURIComponent(orderId)}&amount=${amount}`,
  );
  await expect(page.getByText("결제가 완료되었습니다.")).toBeVisible();
  await expect(page.getByText(`예약 #${reservationId}`)).toBeVisible();

  await page.goto("/me/reservations");
  const reservation = page
    .getByRole("listitem")
    .filter({ hasText: eventTitle })
    .first();
  await expect(reservation).toContainText("예약 완료");
  for (const label of labels) await expect(reservation).toContainText(label);

  await page.goto("/me/payments");
  const payment = page
    .getByRole("listitem")
    .filter({ hasText: eventTitle })
    .first();
  await expect(payment).toContainText("결제 완료");
  await expect(payment).toContainText(`${total.toLocaleString("ko-KR")}원`);
  for (const label of labels) await expect(payment).toContainText(label);
  await payment.getByRole("button", { name: "환불" }).click();
  await payment.getByRole("button", { name: "환불 확정" }).click();
  await expect(payment).toContainText("환불됨");

  await page.goto("/me/reservations");
  await expect(
    page.getByRole("listitem").filter({ hasText: eventTitle }).first(),
  ).toContainText("환불됨");

  // 환불 후 두 좌석이 다시 선택 가능해야 한다.
  await openFirstEvent(page);
  for (const label of labels) {
    await expect(
      page.getByRole("button", { name: new RegExp(`^${label} .*선택 가능$`) }),
    ).toBeAttached();
  }
});
