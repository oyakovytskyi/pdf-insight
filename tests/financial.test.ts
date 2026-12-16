import { it, expect, vi } from "vitest";
import {
  chunkDocument,
  boundedMap,
  unique,
} from "../apps/api/src/services/documents";
import {
  quoteExists,
  amountInQuote,
  dateInQuote,
} from "../apps/api/src/services/grounding";
import { groundedResult } from "../apps/api/src/services/evidence";
const signal = () => new AbortController().signal;
it("retains all characters and original page numbers across chunks", () => {
  const input = {
    fileName: "x.pdf",
    pages: [
      {
        page: 1,
        text: "A".repeat(250) + "\n" + "B".repeat(100),
        source: "text" as const,
      },
      { page: 2, text: "C".repeat(150), source: "ocr" as const },
    ],
  };
  const chunks = chunkDocument(input, 200);
  expect(
    chunks
      .flatMap((c) => c.pages)
      .map((p) => p.text)
      .join(""),
  ).toBe(input.pages.map((p) => p.text).join(""));
  expect(
    chunks.every(
      (c) => c.pages.reduce((sum, p) => sum + p.text.length, 0) <= 200,
    ),
  ).toBe(true);
  expect(chunks.at(-1)?.pages.at(-1)?.page).toBe(2);
});
it("never exceeds concurrency two and preserves source order", async () => {
  let active = 0,
    peak = 0;
  const result = await boundedMap([0, 1, 2, 3], 2, signal(), async (i) => {
    active++;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 5));
    active--;
    return i;
  });
  expect(result).toEqual([0, 1, 2, 3]);
  expect(peak).toBe(2);
});
it("stops scheduling after a failure", async () => {
  const task = vi.fn().mockRejectedValue(new Error("offline"));
  await expect(boundedMap([1, 2, 3, 4], 2, signal(), task)).rejects.toThrow(
    "offline",
  );
  expect(task.mock.calls.length).toBeLessThanOrEqual(2);
});
it("honors cancellation before scheduling", async () => {
  const c = new AbortController();
  c.abort();
  const task = vi.fn();
  await expect(boundedMap([1], 2, c.signal, task)).rejects.toThrow();
  expect(task).not.toHaveBeenCalled();
});
it("keeps conflicting values and periods distinct", () => {
  expect(
    unique([
      { value: 10, context: "old" },
      { value: 10, context: "old" },
      { value: 12, context: "new" },
    ]),
  ).toEqual([
    { value: 10, context: "old" },
    { value: 12, context: "new" },
  ]);
});
it("requires the quote to occur on its cited page", () => {
  const input = {
    fileName: "x.pdf",
    pages: [
      { page: 2, text: "Fee 1 250,50 PLN net.", source: "text" as const },
    ],
  };
  expect(quoteExists(input, 2, "Fee 1 250,50 PLN net.")).toBe(true);
  expect(quoteExists(input, 1, "Fee 1 250,50 PLN net.")).toBe(false);
  expect(quoteExists(input, 2, "Fee 9 000 PLN net.")).toBe(false);
});
it("grounds monetary values without inventing calculated gross", () => {
  expect(amountInQuote(1250.5, "Fee 1 250,50 PLN net", "PLN")).toBe(true);
  expect(amountInQuote(1538.12, "Fee 1 250,50 PLN net", "PLN")).toBe(false);
});
it("grounds dates with actual precision in Polish and English", () => {
  expect(dateInQuote("2027-04-01", "Od dnia 1 kwietnia 2027 r.", "pl")).toBe(
    true,
  );
  expect(dateInQuote("2026-04-01", "Od dnia 1 kwietnia 2027 r.", "pl")).toBe(
    false,
  );
  expect(dateInQuote("2026-03-18", "Due 18.03.2026", "en")).toBe(true);
  expect(dateInQuote("2026-03", "Due in March 2026", "en")).toBe(true);
  expect(dateInQuote("2026-03-01", "Due in March 2026", "en")).toBe(false);
});
it("rejects fabricated evidence before export", () => {
  expect(groundedResult({}, { fileName: "x.pdf", pages: [] })).toBe(null);
});
