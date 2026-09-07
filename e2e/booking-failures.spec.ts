import { expect, test } from "@playwright/test";
import {
  holdSelectedSeat,
  login,
  openFirstEventAndSelectSeat,
} from "./helpers";

test("동시에 같은 좌석을 선점하면 늦은 요청은 409 상태를 반영한다", async ({
  browser,
}) => {
  const firstContext = await browser.newContext();
  const secondContext = await browser.newContext();
  const firstPage = await firstContext.newPage();
  const secondPage = await secondContext.newPage();

  try {
    await login(firstPage);
    const { seatTitle } = await openFirstEventAndSelectSeat(firstPage);
    await login(secondPage);
    await openFirstEventAndSelectSeat(secondPage, seatTitle);

    await holdSelectedSeat(firstPage);
    await secondPage.getByRole("button", { name: "좌석 선점" }).click();
    await expect(
      secondPage.getByText(
        "이미 선점되었거나 예약된 좌석입니다. 좌석 상태를 다시 확인해 주세요.",
      ),
    ).toBeVisible();
    await expect(secondPage).toHaveURL(/\/events\/\d+$/);
  } finally {
    await firstContext.close();
    await secondContext.close();
  }
});

test("결제 성공 URL의 필수 값이 없으면 승인 요청을 보내지 않는다", async ({
  page,
}) => {
  await login(page);
  let confirmRequests = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/payments/toss/confirm"))
      confirmRequests += 1;
  });

  await page.goto(
    "/payments/toss/success?paymentKey=missing-order&amount=90000",
  );
  await expect(
    page.getByText("결제 승인에 필요한 값이 부족합니다."),
  ).toBeVisible();
  expect(confirmRequests).toBe(0);
});
