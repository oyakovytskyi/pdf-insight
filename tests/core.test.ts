import { describe, it, expect, vi } from "vitest";
import {
  AnalysisSchema,
  RequestSchema,
  validDate,
} from "../packages/shared/schema";
import { analyze } from "../apps/api/src/services/analysis";
import { safeFilename, validateFile } from "../apps/web/src/lib/file";
const data = {
  document: {
    fileName: "x.pdf",
    pages: 1,
    language: "en",
    type: "faktura",
    title: null,
    date: null,
  },
  summary:
    "This is an invoice. It lists a design service. Payment is due in March.",
  keyPoints: ["Design service", "Payment due", "Invoice issued"],
  entities: { organizations: [], people: [] },
  amounts: [],
  dates: [],
  keywords: [],
};
const input = {
  fileName: "actual.pdf",
  pages: [
    { page: 1, text: "Invoice for a design service.", source: "text" as const },
  ],
};
describe("untrusted boundaries", () => {
  it("accepts complete data and empty unavailable arrays", () =>
    expect(AnalysisSchema.safeParse(data).success).toBe(true));
  it.each([
    { ...data, document: { ...data.document, type: "wrong" } },
    { ...data, document: { ...data.document, language: "xx" } },
    { ...data, document: { ...data.document, date: "2026-02-30" } },
    {
      ...data,
      amounts: [{ value: Infinity, currency: "EUR", context: "fee" }],
    },
    { ...data, amounts: [{ value: 1, currency: "ZZZ", context: "fee" }] },
    { ...data, keyPoints: ["one"] },
    { ...data, summary: "One sentence." },
    { ...data, entities: { people: "bad", organizations: [] } },
  ])("rejects invalid data", (value) =>
    expect(AnalysisSchema.safeParse(value).success).toBe(false),
  );
  it("rejects missing keys", () =>
    expect(AnalysisSchema.safeParse({ summary: "text" }).success).toBe(false));
  it("checks real leap dates and partial precision", () => {
    expect(validDate("2024-02-29")).toBe(true);
    expect(validDate("2025-02-29")).toBe(false);
    expect(validDate("2026-03")).toBe(true);
  });
  it("rejects empty and unordered requests", () => {
    expect(RequestSchema.safeParse({ ...input, pages: [] }).success).toBe(
      false,
    );
    expect(
      RequestSchema.safeParse({
        ...input,
        pages: [{ ...input.pages[0], page: 2 }],
      }).success,
    ).toBe(false);
  });
  it("overrides guessed metadata and retries once", async () => {
    const provider = vi.fn().mockResolvedValueOnce({}).mockResolvedValue(data);
    const result = await analyze(input, provider, new AbortController().signal);
    expect(provider).toHaveBeenCalledTimes(2);
    expect(result.document.fileName).toBe("actual.pdf");
  });
  it("fails after exactly two invalid responses", async () => {
    const provider = vi.fn().mockResolvedValue({});
    await expect(
      analyze(input, provider, new AbortController().signal),
    ).rejects.toMatchObject({ code: "INVALID_AI_RESPONSE" });
    expect(provider).toHaveBeenCalledTimes(2);
  });
  it("never retries provider failures", async () => {
    const provider = vi.fn().mockRejectedValue(new Error("offline"));
    await expect(
      analyze(input, provider, new AbortController().signal),
    ).rejects.toThrow("offline");
    expect(provider).toHaveBeenCalledTimes(1);
  });
  it("honors cancellation before provider invocation", async () => {
    const provider = vi.fn();
    const c = new AbortController();
    c.abort();
    await expect(analyze(input, provider, c.signal)).rejects.toThrow();
    expect(provider).not.toHaveBeenCalled();
  });
  it("sanitizes filenames", () =>
    expect(safeFilename("../../invoice.pdf")).toBe("_.._invoice.json"));
  it("checks PDF contents and size", async () => {
    await expect(validateFile(new File(["hello"], "a.pdf"))).rejects.toThrow(
      "Zawartość",
    );
    await expect(
      validateFile(new File(["%PDF-1.7"], "a.pdf")),
    ).resolves.toBeUndefined();
  });
});
