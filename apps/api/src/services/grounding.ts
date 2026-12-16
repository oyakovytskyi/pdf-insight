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
export function amountInQuote(value: number, quote: string): boolean {
  const numbers = quote.match(/-?\d+(?:[\s\u00a0\u202f.,]\d+)*/g) ?? [];
  return numbers.some((raw) => {
    const compact = raw.replace(/\s/g, "");
    const last = Math.max(compact.lastIndexOf(","), compact.lastIndexOf("."));
    const decimals = last >= 0 ? compact.length - last - 1 : 0;
    const parsed =
      decimals === 1 || decimals === 2
        ? Number(
            compact.slice(0, last).replace(/[.,]/g, "") +
              "." +
              compact.slice(last + 1),
          )
        : Number(compact.replace(/[.,]/g, ""));
    return Number.isFinite(parsed) && Math.abs(parsed - value) < 0.000001;
  });
}
export function dateInQuote(
  date: string,
  quote: string,
  language: string | null,
): boolean {
  const value = normalized(quote);
  const parts = date.split("-").map(Number);
  const [year, month, day] = parts;
  if (!year) return false;
  const boundary = (s: string) =>
    new RegExp(
      "(^|[^0-9])" + s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^0-9]|$)",
      "u",
    ).test(value);
  if (boundary(date)) return true;
  if (!month) return boundary(String(year));
  if (
    day &&
    [
      String(day).padStart(2, "0") +
        "." +
        String(month).padStart(2, "0") +
        "." +
        year,
      String(day) + "." + month + "." + year,
      month + "/" + day + "/" + year,
    ].some(boundary)
  )
    return true;
  const instant = new Date(Date.UTC(year, month - 1, day ?? 1));
  let monthName: string;
  try {
    monthName =
      new Intl.DateTimeFormat(language ?? "en", {
        day: "numeric",
        month: "long",
        timeZone: "UTC",
      })
        .formatToParts(instant)
        .find((p) => p.type === "month")?.value ?? "";
  } catch {
    return false;
  }
  return (
    !!monthName &&
    value.includes(normalized(monthName)) &&
    boundary(String(year)) &&
    (!day || boundary(String(day)))
  );
}
