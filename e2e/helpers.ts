import { expect, type Page } from "@playwright/test";

export async function login(page: Page, next = "/events") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("아이디").fill("local_user");
  await page.getByLabel("비밀번호").fill("1111");
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replaceAll("/", "\\/")}$`));
}

export async function openFirstEventAndSelectSeat(
  page: Page,
  requestedSeat?: string,
) {
  await page.goto("/events");
  const eventLink = page.locator('main a[href^="/events/"]').first();
  await expect(eventLink).toBeVisible();
  const eventTitle = (
    await eventLink.locator("div").first().innerText()
  ).trim();
  await eventLink.click();
  await expect(page.getByRole("heading", { name: eventTitle })).toBeVisible();
  await expect(page.getByRole("img", { name: "좌석 배치도" })).toBeVisible();

  const seatTitle = requestedSeat
    ? page.locator("svg title").filter({ hasText: requestedSeat }).first()
    : page.locator("svg title").filter({ hasText: "선택 가능" }).first();
  await expect(seatTitle).toBeAttached();
  const selectedSeatTitle = (await seatTitle.textContent())?.trim();
  if (!selectedSeatTitle) throw new Error("Selectable seat title was empty.");
  await seatTitle.evaluate((title) => {
    const parent = title.parentElement;
    const rect =
      parent instanceof SVGRectElement ? parent : parent?.querySelector("rect");
    if (!(rect instanceof SVGRectElement))
      throw new Error("Selectable seat was not found.");
    rect.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

  await expect(page.getByText(/열 \d+번/).last()).toBeVisible();
  return { eventTitle, seatTitle: selectedSeatTitle };
}

export async function holdSelectedSeat(page: Page) {
  await page.getByRole("button", { name: "좌석 선점" }).click();
  await expect(page).toHaveURL(/\/checkout\/\d+$/);
  const reservationId = Number(page.url().split("/").at(-1));
  expect(reservationId).toBeGreaterThan(0);
  return reservationId;
}
