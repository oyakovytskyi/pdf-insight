import { z } from "zod";
import {
  AnalysisShape,
  type AnalysisRequest,
} from "../../../../packages/shared/schema";
import { quoteExists, amountInQuote, dateInQuote } from "./grounding";
const citation = z.object({
  sourcePage: z.number().int().min(1).max(100),
  sourceQuote: z.string().min(8).max(500),
});
export const InternalShape = AnalysisShape.extend({
  summary: z.array(z.string().trim().min(12)).length(3),
  amounts: z
    .array(AnalysisShape.shape.amounts.element.extend(citation.shape))
    .max(25),
  dates: z
    .array(AnalysisShape.shape.dates.element.extend(citation.shape))
    .max(20),
  documentDateEvidence: citation.nullable(),
});
export const ConsolidationShape = AnalysisShape.extend({
  summary: z.array(z.string().trim().min(12)).length(3),
  amounts: AnalysisShape.shape.amounts.max(25),
  dates: AnalysisShape.shape.dates.max(20),
});
export function groundedResult(raw: unknown, input: AnalysisRequest): unknown {
  const parsed = InternalShape.safeParse(raw);
  if (!parsed.success) return null;
  const { documentDateEvidence: dateEvidence, ...data } = parsed.data;
  if (
    data.document.date &&
    (!dateEvidence ||
      !quoteExists(input, dateEvidence.sourcePage, dateEvidence.sourceQuote) ||
      !dateInQuote(
        data.document.date,
        dateEvidence.sourceQuote,
        data.document.language,
      ))
  )
    return null;
  for (const amount of data.amounts)
    if (
      !quoteExists(input, amount.sourcePage, amount.sourceQuote) ||
      !amountInQuote(amount.value, amount.sourceQuote, amount.currency)
    )
      return null;
  for (const date of data.dates)
    if (
      !quoteExists(input, date.sourcePage, date.sourceQuote) ||
      !dateInQuote(date.date, date.sourceQuote, data.document.language)
    )
      return null;
  return {
    ...data,
    amounts: data.amounts.map(({ sourcePage, sourceQuote, ...value }) => ({
      ...value,
      context: `${value.context} [${sourcePage}: «${sourceQuote}»]`,
    })),
    dates: data.dates.map(({ sourcePage, sourceQuote, ...value }) => ({
      ...value,
      context: `${value.context} [${sourcePage}: «${sourceQuote}»]`,
    })),
  };
}
export function evidenceIssues(raw: unknown, input: AnalysisRequest): string[] {
  const result = InternalShape.safeParse(raw);
  if (!result.success)
    return result.error.issues.map(
      (issue) => issue.path.join(".") + ": " + issue.code,
    );
  const data = result.data;
  const issues: string[] = [];
  if (
    data.document.date &&
    (!data.documentDateEvidence ||
      !quoteExists(
        input,
        data.documentDateEvidence.sourcePage,
        data.documentDateEvidence.sourceQuote,
      ) ||
      !dateInQuote(
        data.document.date,
        data.documentDateEvidence.sourceQuote,
        data.document.language,
      ))
  )
    issues.push(
      "documentDateEvidence: source quote/page must contain the document date",
    );
  data.amounts.forEach((value, i) => {
    if (!quoteExists(input, value.sourcePage, value.sourceQuote))
      issues.push(
        `amounts.${i}: quote not copied verbatim from stated source page`,
      );
    else if (!amountInQuote(value.value, value.sourceQuote, value.currency))
      issues.push(`amounts.${i}: monetary value does not match quote`);
  });
  data.dates.forEach((value, i) => {
    if (!quoteExists(input, value.sourcePage, value.sourceQuote))
      issues.push(
        `dates.${i}: quote not copied verbatim from stated source page`,
      );
    else if (
      !dateInQuote(value.date, value.sourceQuote, data.document.language)
    )
      issues.push(`dates.${i}: ISO date does not match source quote precision`);
  });
  return issues;
}
