import { it, expect } from "vitest";
import {
  groundedResult,
  repairEvidence,
} from "../apps/api/src/services/evidence";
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
        context: "Service fee 500 EUR net. [1: «Service fee 500 EUR net.»]",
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
it("keeps verified facts while excluding unsupported optional facts after correction", () => {
  const mixed = {
    ...raw,
    amounts: [raw.amounts[0], { ...raw.amounts[0], value: 615 }],
    dates: [raw.dates[0], { ...raw.dates[0], date: "2027-03-18" }],
  };
  expect(groundedResult(mixed, input)).toBeNull();
  expect(groundedResult(mixed, input, true)).toMatchObject({
    amounts: [{ value: 500 }],
    dates: [{ date: "2026-03-18" }],
  });
});
it("repairs an inaccurate citation from the original cited page", () => {
  const inaccurate = {
    ...raw,
    amounts: [{ ...raw.amounts[0], sourceQuote: "500 euros net" }],
  };
  expect(groundedResult(inaccurate, input)).toBeNull();
  expect(
    groundedResult(repairEvidence(inaccurate, input), input),
  ).toMatchObject({ amounts: [{ value: 500 }] });
  const wrongPage = {
    ...inaccurate,
    amounts: [{ ...inaccurate.amounts[0], sourcePage: 2 }],
  };
  expect(groundedResult(repairEvidence(wrongPage, input), input)).toMatchObject(
    { amounts: [{ value: 500 }] },
  );
});
it("removes an unsupported document identifier from fact context", () => {
  const withInventedId = {
    ...raw,
    dates: [
      { ...raw.dates[0], context: "payment due on invoice nr FZ/2026/003/007" },
    ],
  };
  const result = groundedResult(withInventedId, input) as {
    dates: { context: string }[];
  };
  expect(result.dates[0]?.context).not.toContain("FZ/2026/003/007");
  expect(result.dates[0]?.context).toContain("Payment due 18.03.2026.");
});
it("keeps an explicitly printed VAT amount even when the model omits it", () => {
  const vatInput = {
    ...input,
    pages: [
      {
        ...input.pages[0]!,
        text:
          input.pages[0]!.text +
          "\npodatek VAT\n\nw stawce 23%, tj. 42 435,00 zł, co daje 226 935,00 zł brutto\nCeny nie zawierają VAT. Koszty dojazdu to 1,15 zł za km.",
      },
    ],
  };
  expect(groundedResult(raw, vatInput)).toMatchObject({
    amounts: [{ value: 500 }, { value: 42435, currency: "PLN" }],
  });
  expect(
    (
      groundedResult(raw, vatInput) as { amounts: { value: number }[] }
    ).amounts.some((amount) => amount.value === 226935),
  ).toBe(false);
  expect(
    (
      groundedResult(raw, vatInput) as { amounts: { value: number }[] }
    ).amounts.some((amount) => amount.value === 1.15),
  ).toBe(false);
});
it("keeps a guaranteed availability clause in key points", () => {
  const serviceInput = {
    ...input,
    pages: [
      {
        ...input.pages[0]!,
        text:
          input.pages[0]!.text +
          "\nGwarantowana dostępność Systemu wynosi 99,5% w skali miesiąca.",
      },
    ],
  };
  expect(
    (
      groundedResult(raw, serviceInput) as { keyPoints: string[] }
    ).keyPoints.some((point) => point.includes("99,5%")),
  ).toBe(true);
});
