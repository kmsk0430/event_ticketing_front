import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("보호 화면은 로그인 후 원래 경로로 돌아간다", async ({ page }) => {
  await page.goto("/me/reservations");
  await expect(page).toHaveURL(/\/login\?next=%2Fme%2Freservations$/);

  await login(page, "/me/reservations");
  await expect(page.getByRole("heading", { name: "내 예약" })).toBeVisible();
});
