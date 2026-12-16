import { it, expect, vi } from "vitest";
import { cloudflareProvider } from "../apps/api/src/services/analysis";
it("merges financial contexts without overwriting amended amounts", async () => {
  const fee = { value: 13100, currency: "PLN", context: "amended monthly fee" };
  const licence = { value: 8600, currency: "EUR", context: "annual licence" };
  const run = vi
    .fn()
    .mockResolvedValueOnce({ response: { amounts: [licence] } })
    .mockResolvedValueOnce({
      response: {
        summary: ["First sentence", "Second sentence", "Third sentence"],
        amounts: [fee],
      },
    });
  const result = await cloudflareProvider({ run } as unknown as Ai)(
    {
      fileName: "x.pdf",
      pages: Array.from({ length: 5 }, (_, i) => ({
        page: i + 1,
        text: "Document text",
        source: "text",
      })),
    },
    "",
    new AbortController().signal,
  );
  expect(run).toHaveBeenCalledTimes(2);
  expect(result).toMatchObject({
    amounts: [licence, fee],
    summary: "First sentence. Second sentence. Third sentence.",
  });
});
