import { test, expect } from "@playwright/test";
test("public invoice upload, real AI, JSON download", async ({ page }) => {
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Twój dokument. Jasny obraz." }),
  ).toBeVisible();
  await page
    .getByLabel("Wybierz plik PDF", { exact: true })
    .setInputFiles("tests/fixtures/invoice.pdf");
  await page.getByRole("button", { name: "Analizuj dokument" }).click();
  await expect(page.locator(".results")).toBeVisible({ timeout: 45000 });
  await expect(page.locator(".summary")).toContainText("500");
  await page.getByText("Podgląd JSON", { exact: true }).click();
  await expect(page.locator("pre")).toContainText('"currency": "EUR"');
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz JSON" }).click();
  const download = await event;
  expect(download.suggestedFilename()).toBe("invoice.json");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.screenshot({
    path: "docs/screenshots/result-mobile.png",
    fullPage: true,
  });
});
test("rejects invalid file contents", async ({ page }) => {
  await page.goto("./");
  await page.getByLabel("Wybierz plik PDF", { exact: true }).setInputFiles({
    name: "invalid.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("bad"),
  });
  await expect(page.getByRole("alert")).toContainText("Zawartość");
});
