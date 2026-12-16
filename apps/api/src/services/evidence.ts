import { z } from "zod";
import {
  AnalysisShape,
  type AnalysisRequest,
} from "../../../../packages/shared/schema";
import {
  quoteExists,
  amountInQuote,
  dateInQuote,
  inheritedCurrency,
} from "./grounding";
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
export function repairEvidence(raw: unknown, input: AnalysisRequest): unknown {
  const parsed = InternalShape.safeParse(raw);
  if (!parsed.success) return raw;
  const data = parsed.data;
  const passages = (page: number): string[] => {
    const text = input.pages
      .filter((p) => p.page === page)
      .map((p) => p.text)
      .join("\n");
    const lines = text
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    return lines
      .flatMap((line, i) => [
        line,
        i + 1 < lines.length ? `${line}\n${lines[i + 1]}` : line,
      ])
      .filter((s) => s.length >= 8 && s.length <= 500);
  };
  const amounts = data.amounts.map((fact) => {
    const localQuote = passages(fact.sourcePage).find((s) =>
      amountInQuote(
        fact.value,
        s,
        fact.currency,
        inheritedCurrency(input, fact.sourcePage),
      ),
    );
    if (localQuote) return { ...fact, sourceQuote: localQuote };
    if (
      quoteExists(input, fact.sourcePage, fact.sourceQuote) &&
      amountInQuote(
        fact.value,
        fact.sourceQuote,
        fact.currency,
        inheritedCurrency(input, fact.sourcePage),
      )
    )
      return fact;
    const matches = [...new Set(input.pages.map((p) => p.page))].flatMap(
      (page) => {
        const sourceQuote = passages(page).find((s) =>
          amountInQuote(
            fact.value,
            s,
            fact.currency,
            inheritedCurrency(input, page),
          ),
        );
        return sourceQuote ? [{ sourcePage: page, sourceQuote }] : [];
      },
    );
    return matches.length === 1 ? { ...fact, ...matches[0] } : fact;
  });
  const dates = data.dates.map((fact) => {
    if (
      quoteExists(input, fact.sourcePage, fact.sourceQuote) &&
      dateInQuote(fact.date, fact.sourceQuote, data.document.language)
    )
      return fact;
    const sourceQuote = passages(fact.sourcePage).find((s) =>
      dateInQuote(fact.date, s, data.document.language),
    );
    return sourceQuote ? { ...fact, sourceQuote } : fact;
  });
  const prior = data.documentDateEvidence;
  const documentDateEvidence =
    data.document.date &&
    (!prior ||
      !quoteExists(input, prior.sourcePage, prior.sourceQuote) ||
      !dateInQuote(
        data.document.date,
        prior.sourceQuote,
        data.document.language,
      ))
      ? (() => {
          const found = input.pages.flatMap((p) =>
            passages(p.page)
              .filter((s) =>
                dateInQuote(data.document.date!, s, data.document.language),
              )
              .map((sourceQuote) => ({ sourcePage: p.page, sourceQuote })),
          );
          return found[0] ?? prior;
        })()
      : prior;
  return { ...data, amounts, dates, documentDateEvidence };
}
export function groundedResult(
  raw: unknown,
  input: AnalysisRequest,
  omitUnsupported = false,
): unknown {
  const parsed = InternalShape.safeParse(raw);
  if (!parsed.success) return null;
  const { documentDateEvidence: dateEvidence, ...data } = parsed.data;
  const validDocumentDate = !(
    data.document.date &&
    (!dateEvidence ||
      !quoteExists(input, dateEvidence.sourcePage, dateEvidence.sourceQuote) ||
      !dateInQuote(
        data.document.date,
        dateEvidence.sourceQuote,
        data.document.language,
      ))
  );
  const validAmount = (amount: (typeof data.amounts)[number]) =>
    quoteExists(input, amount.sourcePage, amount.sourceQuote) &&
    amountInQuote(
      amount.value,
      amount.sourceQuote,
      amount.currency,
      inheritedCurrency(input, amount.sourcePage),
    );
  const validDate = (date: (typeof data.dates)[number]) =>
    quoteExists(input, date.sourcePage, date.sourceQuote) &&
    dateInQuote(date.date, date.sourceQuote, data.document.language);
  const cleanContext = (context: string) =>
    context
      .replace(
        /\b(?:nr\s+)?[A-Za-z]{1,5}[/-][A-Za-z0-9/-]*\d[A-Za-z0-9/-]*\b/gu,
        (token) =>
          input.pages.some((page) =>
            page.text.includes(token.replace(/^nr\s+/u, "")),
          )
            ? token
            : "",
      )
      .replace(/\s{2,}/gu, " ")
      .trim();
  const supportedContext = (context: string, quote: string) => {
    const words = (value: string) =>
      new Set(
        value
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/gu, "")
          .match(/[a-z]{5,}/gu) ?? [],
      );
    const sourceWords = words(quote);
    const overlap = [...words(context)].filter((word) =>
      sourceWords.has(word),
    ).length;
    return overlap >= 2 ? cleanContext(context) : quote.replace(/\s+/gu, " ");
  };
  if (
    !omitUnsupported &&
    (!validDocumentDate ||
      data.amounts.some((a) => !validAmount(a)) ||
      data.dates.some((d) => !validDate(d)))
  )
    return null;
  const verifiedAmounts = data.amounts
    .filter(validAmount)
    .map(({ sourcePage, sourceQuote, ...value }) => ({
      ...value,
      context: `${supportedContext(value.context, sourceQuote)} [${sourcePage}: «${sourceQuote}»]`,
    }));
  for (const page of input.pages) {
    const lines = page.text
      .split(/\r?\n/u)
      .map((line) => line.trim())
      .filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const line = [lines[i], lines[i + 1]].filter(Boolean).join("\n");
      const vat = /\bVAT\b/iu.exec(lines[i] ?? "");
      if (!vat || line.length < 8 || line.length > 500) continue;
      const afterVat = line.slice(vat.index + vat[0].length);
      const match =
        /((?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)[.,]\d{2})\s*(PLN|zł|EUR|€|USD|\$)/iu.exec(
          afterVat,
        );
      if (
        match &&
        /\b(?:tj|kwota|wynosi|amount|tax)\b/iu.test(
          afterVat.slice(0, match.index),
        )
      ) {
        const marker = match[2]!.toUpperCase();
        const currency = (
          marker === "ZŁ"
            ? "PLN"
            : marker === "€"
              ? "EUR"
              : marker === "$"
                ? "USD"
                : marker
        ) as "PLN" | "EUR" | "USD";
        const value = Number(
          match[1]!.replace(/[ \u00a0\u202f]/gu, "").replace(",", "."),
        );
        if (
          Number.isFinite(value) &&
          amountInQuote(value, line, currency) &&
          !verifiedAmounts.some(
            (prior) => prior.value === value && prior.currency === currency,
          )
        )
          verifiedAmounts.push({
            value,
            currency,
            context: `VAT [${page.page}: «${line}»]`,
          });
      }
    }
  }
  const serviceLevel = input.pages.flatMap((page) =>
    page.text
      .split(/\r?\n/u)
      .map((line) => line.trim())
      .filter(
        (line) =>
          /(?:gwarantowan[aeą]?\s+dostępność|guaranteed\s+availability)/iu.test(
            line,
          ) && /\b\d{1,3}(?:[.,]\d+)?\s*%/u.test(line),
      )
      .map((line) => `${line} (str. ${page.page})`),
  )[0];
  const keyPoints =
    serviceLevel &&
    !data.keyPoints.some((point) =>
      /(?:gwarantowan[aeą]?\s+dostępność|guaranteed\s+availability)/iu.test(
        point,
      ),
    )
      ? [...data.keyPoints.slice(0, 6), serviceLevel]
      : data.keyPoints;
  return {
    ...data,
    keyPoints,
    document: {
      ...data.document,
      date: validDocumentDate ? data.document.date : null,
    },
    amounts: verifiedAmounts,
    dates: data.dates
      .filter(validDate)
      .map(({ sourcePage, sourceQuote, ...value }) => ({
        ...value,
        context: `${cleanContext(value.context)} [${sourcePage}: «${sourceQuote}»]`,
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
    else if (
      !amountInQuote(
        value.value,
        value.sourceQuote,
        value.currency,
        inheritedCurrency(input, value.sourcePage),
      )
    )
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
