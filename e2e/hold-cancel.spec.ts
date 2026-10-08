import { expect, test } from "@playwright/test";
import {
  holdSelectedSeat,
  login,
  openFirstEventAndSelectSeat,
} from "./helpers";

test("결제 준비 화면에서 선점을 취소하면 좌석이 바로 풀린다", async ({
  page,
}) => {
  await login(page);
  const { seatTitle } = await openFirstEventAndSelectSeat(page);
  await holdSelectedSeat(page);

  await page.getByRole("button", { name: "선점 취소" }).click();
  await expect(
    page.getByRole("group", { name: "선점 취소 확인" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "선점 취소 확정" }).click();
  await expect(page.getByText("선점을 취소했습니다.")).toBeVisible();
  await expect(page.getByRole("button", { name: "결제 준비" })).toBeDisabled();

  await openFirstEventAndSelectSeat(page, seatTitle.split(" · ")[0]);
  await expect(
    page.getByRole("region", { name: "내 선점", exact: true }),
  ).toHaveCount(0);
});

test("이벤트 화면의 내 선점 패널에서 좌석을 확인하고 취소할 수 있다", async ({
  page,
}) => {
  await login(page);
  const { seatTitle } = await openFirstEventAndSelectSeat(page);
  const reservationId = await holdSelectedSeat(page);
  const seatName = seatTitle.split(" · ")[0];

  await page.goBack();
  await expect(page.getByRole("img", { name: "좌석 배치도" })).toBeVisible();
  const panel = page.getByRole("region", { name: "내 선점", exact: true });
  await expect(panel).toContainText("내가 선점한 좌석");
  await expect(panel).toContainText(seatName);
  await expect(panel).toContainText(/남은 시간 \d:\d\d/);
  await expect(panel.getByRole("link", { name: "결제 계속" })).toHaveAttribute(
    "href",
    `/checkout/${reservationId}`,
  );
  await expect(
    page.getByRole("button", { name: new RegExp(`^${seatName} .*내 선점$`) }),
  ).toBeAttached();

  await panel.getByRole("button", { name: "선점 취소" }).click();
  await panel.getByRole("button", { name: "선점 취소 확정" }).click();
  await expect(
    page.getByRole("region", { name: "내 선점", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: new RegExp(`^${seatName} .*선택 가능$`) }),
  ).toBeAttached();
});
