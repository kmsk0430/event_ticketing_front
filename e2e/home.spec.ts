import { expect, test } from "@playwright/test";

test("shows the project home", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Event Ticketing" }),
  ).toBeVisible();
});
