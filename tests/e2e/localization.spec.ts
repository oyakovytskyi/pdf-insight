import { test, expect } from "@playwright/test";
test("Polish default, English switch, translated errors and persistence", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  await expect(
    page.getByRole("button", { name: "PL", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your document. A clear picture." }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByLabel("Choose a PDF file", { exact: true }).setInputFiles({
    name: "invalid.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("bad"),
  });
  await expect(page.getByRole("alert")).toHaveText(
    "The file contents are not a PDF document.",
  );
  await page.getByRole("button", { name: "PL", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Zawartość");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.screenshot({
    path: "docs/screenshots/english-mobile.png",
    fullPage: true,
  });
});
test("English result labels retain Polish document content and raw JSON", async ({
  page,
}) => {
  const data = {
    document: {
      fileName: "invoice.pdf",
      pages: 1,
      language: "pl",
      type: "faktura",
      title: "Polska faktura",
      date: "2026-03-04",
    },
    summary: "To jest faktura. Dotyczy usługi. Podaje termin płatności.",
    keyPoints: ["Usługa", "Kwota", "Termin"],
    entities: { organizations: [], people: [] },
    amounts: [{ value: 500, currency: "EUR", context: "Usługa netto" }],
    dates: [],
    keywords: [],
  };
  await page.route("**/api/v1/analyze", (r) =>
    r.fulfill({ json: { data, warnings: [], durationMs: 100 } }),
  );
  await page.goto("./");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await page
    .getByLabel("Choose a PDF file", { exact: true })
    .setInputFiles("tests/fixtures/invoice.pdf");
  await page
    .getByRole("button", { name: "Analyze document", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Key facts", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".results")).toBeVisible();
  await expect(page.locator(".summary")).toContainText(data.summary);
  await expect(page.locator(".metadata")).toContainText("Language: pl");
  await page.getByText("JSON preview", { exact: true }).click();
  expect(JSON.parse(await page.locator("pre").innerText())).toEqual(data);
  await page.getByRole("button", { name: "PL", exact: true }).click();
  await expect(
    page
      .locator(".results")
      .getByRole("heading", { name: "Kluczowe informacje" }),
  ).toBeVisible();
  expect(JSON.parse(await page.locator("pre").innerText())).toEqual(data);
});
