import { it, expect, vi } from "vitest";
import { analyze } from "../apps/api/src/services/analysis";
import { AnalysisSchema } from "../packages/shared/schema";
const base = AnalysisSchema.parse({
  document: {
    fileName: "x.pdf",
    pages: 1,
    language: "en",
    type: "umowa",
    title: null,
    date: null,
  },
  summary: "This is a contract. It specifies a fee. An amendment changes it.",
  keyPoints: ["Contract", "Fee", "Amendment"],
  entities: { organizations: [], people: [] },
  amounts: [],
  dates: [],
  keywords: [],
});
it("reduces all chunks and retains historical and amended facts without summing", async () => {
  let calls = 0;
  const provider = vi.fn(async () => {
    calls++;
    if (calls === 1)
      return {
        ...base,
        amounts: [
          { value: 100, currency: "EUR", context: "original monthly fee" },
        ],
      };
    if (calls === 2)
      return {
        ...base,
        amounts: [
          {
            value: 120,
            currency: "EUR",
            context: "monthly fee from amendment",
          },
        ],
      };
    return {
      ...base,
      summary:
        "This contract defines services. A later amendment raises the monthly fee. Original and amended periods remain distinct.",
    };
  });
  const result = await analyze(
    {
      fileName: "actual.pdf",
      pages: [
        { page: 1, text: "A".repeat(28000), source: "text" },
        { page: 2, text: "B".repeat(28000), source: "text" },
      ],
    },
    provider,
    new AbortController().signal,
  );
  expect(provider).toHaveBeenCalledTimes(3);
  expect(result.amounts.map((a) => a.value)).toEqual([100, 120]);
  expect(result.document.pages).toBe(2);
  expect(result.document.fileName).toBe("actual.pdf");
  expect(result.summary).toContain("later amendment");
});
