import { z } from "zod";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_TEXT = 40_000;
export const MAX_PAGES = 100;
export const MAX_BODY = 650_000;
const text = z.string().min(1).max(4000);
const languages = new Set(
  "aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu".split(
    " ",
  ),
);
const currencies = new Set(Intl.supportedValuesOf("currency"));
export function validDate(value: string): boolean {
  if (!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || (month !== undefined && (month < 1 || month > 12))) return false;
  if (day === undefined) return true;
  return (
    day >= 1 && day <= new Date(Date.UTC(year, month ?? 1, 0)).getUTCDate()
  );
}
const date = z
  .string()
  .refine(validDate, "Use a real ISO date without inventing precision");
export const AnalysisShape = z.strictObject({
  document: z.strictObject({
    fileName: z.string().min(1).max(255),
    pages: z.number().int().min(1).max(MAX_PAGES),
    language: z
      .string()
      .refine((v) => languages.has(v), "ISO 639-1 required")
      .nullable(),
    type: z.enum(["faktura", "umowa", "oferta", "raport", "inne"]),
    title: text.nullable(),
    date: date.nullable(),
  }),
  summary: z.string().min(1).max(6000),
  keyPoints: z
    .array(text)
    .max(7)
    .refine(
      (v) => v.length === 0 || v.length >= 3,
      "3–7 points or [] when unavailable",
    ),
  entities: z.strictObject({
    organizations: z.array(text).max(100),
    people: z.array(text).max(100),
  }),
  amounts: z
    .array(
      z.strictObject({
        value: z.number().finite(),
        currency: z
          .string()
          .refine((v) => currencies.has(v), "ISO 4217 required"),
        context: text,
      }),
    )
    .max(150),
  dates: z.array(z.strictObject({ date, context: text })).max(150),
  keywords: z.array(text).max(30),
});
export function sentenceCount(value: string, language: string | null): number {
  return [
    ...new Intl.Segmenter(language ?? "en", {
      granularity: "sentence",
    }).segment(value),
  ].filter((s) => s.segment.trim()).length;
}
export const AnalysisSchema = AnalysisShape.superRefine((value, ctx) => {
  const count = sentenceCount(value.summary, value.document.language);
  if (count < 3 || count > 5)
    ctx.addIssue({
      code: "custom",
      path: ["summary"],
      message: "Summary must contain 3–5 sentences",
    });
});
export type Analysis = z.infer<typeof AnalysisSchema>;
export const PageSchema = z.strictObject({
  page: z.number().int().min(1).max(MAX_PAGES),
  text: z.string().max(MAX_TEXT),
  source: z.enum(["text", "ocr", "unread"]),
});
export const RequestSchema = z
  .strictObject({
    fileName: z.string().min(1).max(255),
    pages: z.array(PageSchema).min(1).max(MAX_PAGES),
  })
  .superRefine((v, c) => {
    if (v.pages.reduce((n, p) => n + p.text.length, 0) > MAX_TEXT)
      c.addIssue({ code: "custom", message: "Document exceeds text limit" });
    if (!v.pages.some((p) => p.text.trim().length > 0))
      c.addIssue({ code: "custom", message: "No readable text" });
    if (v.pages.some((p, i) => p.page !== i + 1))
      c.addIssue({
        code: "custom",
        message: "Pages must be complete and ordered",
      });
  });
export type AnalysisRequest = z.infer<typeof RequestSchema>;
export const ResponseSchema = z.strictObject({
  data: AnalysisSchema,
  warnings: z.array(z.string().max(1000)).max(110),
  durationMs: z.number().nonnegative(),
});
export type AnalysisResponse = z.infer<typeof ResponseSchema>;
export const ErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    retryable: z.boolean(),
  }),
});
