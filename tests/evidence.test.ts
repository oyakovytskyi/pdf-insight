import { it, expect } from "vitest";
import { groundedResult } from "../apps/api/src/services/evidence";
const input = {
  fileName: "x.pdf",
  pages: [
    {
      page: 1,
      text: "Invoice issued 2026-03-04. Service fee 500 EUR net. Payment due 18.03.2026.",
      source: "text" as const,
    },
  ],
};
const raw = {
  document: {
    fileName: "x.pdf",
    pages: 1,
    language: "en",
    type: "faktura",
    title: null,
    date: "2026-03-04",
  },
  documentDateEvidence: {
    sourcePage: 1,
    sourceQuote: "Invoice issued 2026-03-04.",
  },
  summary: [
    "This is an invoice.",
    "It states a service fee.",
    "It states a payment date.",
  ],
  keyPoints: ["Invoice", "Service fee", "Payment date"],
  entities: { organizations: [], people: [] },
  amounts: [
    {
      value: 500,
      currency: "EUR",
      context: "net service fee",
      sourcePage: 1,
      sourceQuote: "Service fee 500 EUR net.",
    },
  ],
  dates: [
    {
      date: "2026-03-18",
      context: "payment due",
      sourcePage: 1,
      sourceQuote: "Payment due 18.03.2026.",
    },
  ],
  keywords: [],
};
it("exports source passages without changing the required schema", () => {
  expect(groundedResult(raw, input)).toMatchObject({
    amounts: [
      {
        value: 500,
        context: "net service fee [1: «Service fee 500 EUR net.»]",
      },
    ],
    dates: [{ date: "2026-03-18" }],
  });
  expect(groundedResult(raw, input)).not.toHaveProperty("documentDateEvidence");
});
it("rejects fabricated amounts, dates and page references", () => {
  expect(
    groundedResult(
      { ...raw, amounts: [{ ...raw.amounts[0], value: 615 }] },
      input,
    ),
  ).toBeNull();
  expect(
    groundedResult(
      { ...raw, dates: [{ ...raw.dates[0], date: "2027-03-18" }] },
      input,
    ),
  ).toBeNull();
  expect(
    groundedResult(
      { ...raw, amounts: [{ ...raw.amounts[0], sourcePage: 2 }] },
      input,
    ),
  ).toBeNull();
});
it("rejects empty or punctuation-only summary items", () => {
  expect(
    groundedResult(
      { ...raw, summary: ["This is an invoice.", "", "."] },
      input,
    ),
  ).toBeNull();
});
