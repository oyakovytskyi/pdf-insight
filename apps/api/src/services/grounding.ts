import { type AnalysisRequest } from "../../../../packages/shared/schema";
function normalized(value: string) {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}
export function quoteExists(
  input: AnalysisRequest,
  page: number,
  quote: string,
): boolean {
  return (
    quote.trim().length >= 8 &&
    input.pages.some(
      (p) => p.page === page && normalized(p.text).includes(normalized(quote)),
    )
  );
}
const currencyMarks: Record<string, RegExp> = {
  PLN: /^(?:pln|zł|złot(?:ych|e)?)$/iu,
  EUR: /^(?:eur|€|euro)$/iu,
  USD: /^(?:usd|\$|dollars?)$/iu,
  GBP: /^(?:gbp|£|pounds?)$/iu,
};
export function amountInQuote(
  value: number,
  quote: string,
  currency: string,
  inheritedCurrency?: string,
): boolean {
  const mark =
    currencyMarks[currency.toUpperCase()] ??
    new RegExp(`^${currency.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "iu");
  // Keep table dividers; normalize OCR line breaks inside a monetary grouping.
  const cells = quote.normalize("NFKC").split("|");
  for (const cell of cells) {
    const text = cell.replace(/\s+/gu, " ");
    const candidates = text.matchAll(
      /(?<![\d.,])(?:\d{1,3}(?:[ \u00a0\u202f.,]\d{3})+|\d+)(?:[.,]\d{1,2})?(?![\d.,])/gu,
    );
    for (const candidate of candidates) {
      const raw = candidate[0];
      const at = candidate.index;
      if (at === undefined) continue;
      const after = text
        .slice(at + raw.length)
        .match(
          /^\s*(pln|zł|złotych|złote|eur|€|euro|usd|\$|dollars?|gbp|£|pounds?)/iu,
        );
      const before = text
        .slice(0, at)
        .match(
          /(pln|zł|złotych|złote|eur|€|euro|usd|\$|dollars?|gbp|£|pounds?)\s*$/iu,
        );
      const localCurrency = after?.[1] ?? before?.[1];
      if (
        localCurrency
          ? !mark.test(localCurrency)
          : inheritedCurrency !== currency
      )
        continue;
      const compact = raw.replace(/[ \u00a0\u202f]/g, "");
      const decimal = compact.match(/[.,]\d{1,2}$/)?.[0];
      const whole = (
        decimal ? compact.slice(0, -decimal.length) : compact
      ).replace(/[.,]/g, "");
      const parsed = Number(whole + (decimal ? "." + decimal.slice(1) : ""));
      const negative =
        /(?:^|\s)[-−]\s*$/.test(text.slice(0, at)) ||
        (/^\s*\(/.test(text.slice(0, at)) &&
          /^\)/.test(text.slice(at + raw.length)));
      if (
        Number.isFinite(parsed) &&
        Math.abs((negative ? -parsed : parsed) - value) < 0.000001
      )
        return true;
    }
  }
  return false;
}
export function inheritedCurrency(
  input: AnalysisRequest,
  page: number,
): string | undefined {
  const text = input.pages
    .filter((p) => p.page === page)
    .map((p) => p.text)
    .join(" ");
  const seen = new Set<string>();
  for (const match of text.matchAll(/\b(?:PLN|EUR|USD|GBP)\b|[€$£]|zł/giu)) {
    const token = match[0].toUpperCase();
    seen.add(
      token === "ZŁ"
        ? "PLN"
        : token === "€"
          ? "EUR"
          : token === "$"
            ? "USD"
            : token === "£"
              ? "GBP"
              : token,
    );
  }
  return seen.size === 1 ? [...seen][0] : undefined;
}
const months: Record<string, number> = {
  stycznia: 1,
  styczen: 1,
  lutego: 2,
  luty: 2,
  marca: 3,
  marzec: 3,
  kwietnia: 4,
  kwiecien: 4,
  maja: 5,
  maj: 5,
  czerwca: 6,
  czerwiec: 6,
  lipca: 7,
  lipiec: 7,
  sierpnia: 8,
  sierpien: 8,
  wrzesnia: 9,
  wrzesien: 9,
  pazdziernika: 10,
  pazdziernik: 10,
  listopada: 11,
  listopad: 11,
  grudnia: 12,
  grudzien: 12,
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
};
function fold(value: string) {
  return normalized(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
function iso(year: number, month?: number, day?: number) {
  if (month && (month < 1 || month > 12)) return null;
  if (
    day &&
    month &&
    (day < 1 || new Date(Date.UTC(year, month - 1, day)).getUTCDate() !== day)
  )
    return null;
  return (
    String(year).padStart(4, "0") +
    (month ? "-" + String(month).padStart(2, "0") : "") +
    (day ? "-" + String(day).padStart(2, "0") : "")
  );
}
export function dateInQuote(
  date: string,
  quote: string,
  language: string | null,
): boolean {
  const text = fold(quote);
  const found = new Set<string>();
  const collect = (
    pattern: RegExp,
    convert: (m: RegExpMatchArray) => string | null,
  ) => {
    for (const match of text.matchAll(pattern)) {
      const value = convert(match);
      if (value) found.add(value);
    }
  };
  collect(/\b(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?\b/gu, (m) =>
    iso(+m[1]!, +m[2]!, m[3]! ? +m[3]! : undefined),
  );
  collect(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/gu, (m) =>
    iso(+m[3]!, +m[2]!, +m[1]!),
  );
  collect(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/gu, (m) =>
    language === "en"
      ? iso(+m[3]!, +m[1]!, +m[2]!)
      : language === "pl"
        ? iso(+m[3]!, +m[2]!, +m[1]!)
        : null,
  );
  collect(/\b(\d{1,2})\s+([a-z]+)\s+(\d{4})\b/gu, (m) =>
    months[m[2]!] ? iso(+m[3]!, months[m[2]!], +m[1]!) : null,
  );
  collect(/\b([a-z]+)\s+(\d{1,2}),?\s+(\d{4})\b/gu, (m) =>
    months[m[1]!] ? iso(+m[3]!, months[m[1]!], +m[2]!) : null,
  );
  collect(/\b([a-z]+)\s+(\d{4})\b/gu, (m) =>
    months[m[1]!] ? iso(+m[2]!, months[m[1]!]) : null,
  );
  collect(/\b(\d{4})\b/gu, (m) => iso(+m[1]!));
  return found.has(date);
}
