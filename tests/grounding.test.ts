import { expect, it } from "vitest";
import { amountInQuote, dateInQuote } from "../apps/api/src/services/grounding";

it("keeps numeric table cells separate and checks the currency", () => {
  const row = "1 | 55 350,00 PLN | 30 | 184 500,00 PLN";
  expect(amountInQuote(55350, row, "PLN")).toBe(true);
  expect(amountInQuote(184500, row, "PLN")).toBe(true);
  expect(amountInQuote(155350, row, "PLN")).toBe(false);
  expect(amountInQuote(30184500, row, "PLN")).toBe(false);
  expect(amountInQuote(55350, row, "EUR")).toBe(false);
  expect(amountInQuote(1042027, "1.04.2027", "PLN")).toBe(false);
  expect(amountInQuote(12300, "abonament 12\n300,00 PLN netto", "PLN")).toBe(
    true,
  );
});

it("grounds complete dates without borrowing components from another date", () => {
  const quote = "20 marca 2026 r. oraz 31 marca 2027 r.";
  expect(dateInQuote("2026-03-20", quote, "pl")).toBe(true);
  expect(dateInQuote("2027-03-31", quote, "pl")).toBe(true);
  expect(dateInQuote("2027-03-20", quote, "pl")).toBe(false);
  expect(dateInQuote("2027-04-01", "1 kwietnia\n2027 r.", "pl")).toBe(true);
  expect(dateInQuote("2027-04-01", "April 1, 2027", "en")).toBe(true);
  expect(dateInQuote("2027-04", "kwietnia 2027", "pl")).toBe(true);
  expect(dateInQuote("2027-04-01", "kwietnia 2027", "pl")).toBe(false);
});
