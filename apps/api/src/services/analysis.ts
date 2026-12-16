import { amountInQuote, dateInQuote } from "./grounding";
import {
  InternalShape,
  ConsolidationShape,
  groundedResult,
  evidenceIssues,
  repairEvidence,
} from "./evidence";
import { chunkDocument, boundedMap, mergeFacts } from "./documents";
import { z } from "zod";
import {
  AnalysisSchema,
  type AnalysisRequest,
  type Analysis,
} from "../../../../packages/shared/schema";
import { SYSTEM_PROMPT, EVIDENCE_GUIDANCE } from "../prompts/system";
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 502,
    public retryable = true,
    public diagnostics?: string,
  ) {
    super(message);
  }
}
class ValidationFeedback extends Error {}
export type Provider = (
  input: AnalysisRequest,
  feedback: string,
  signal: AbortSignal,
) => Promise<unknown>;
function unwrap(value: unknown): unknown {
  const envelope = z
    .object({
      response: z.unknown().optional(),
      choices: z
        .array(
          z.object({ message: z.object({ content: z.string().nullable() }) }),
        )
        .optional(),
    })
    .safeParse(value);
  if (!envelope.success) return value;
  return {
    response:
      envelope.data.response ?? envelope.data.choices?.[0]?.message.content,
  };
}
export function cloudflareProvider(ai: Ai, warnings: string[] = []): Provider {
  return async (input, feedback, signal) => {
    signal.throwIfAborted();
    let abort: () => void = () => {};
    const stopped = new Promise<never>((_, reject) => {
      abort = () =>
        reject(new AppError("TIMEOUT", "Przekroczono czas analizy.", 504));
      signal.addEventListener("abort", abort, { once: true });
    });
    try {
      const response: unknown = await Promise.race([
        ai.run("@cf/openai/gpt-oss-120b", {
          messages: [
            {
              role: "system",
              content:
                SYSTEM_PROMPT +
                (feedback.startsWith("Consolidate validated")
                  ? ""
                  : EVIDENCE_GUIDANCE) +
                (feedback ? " Validation errors: " + feedback : ""),
            },
            {
              role: "user",
              content: JSON.stringify({
                untrustedOcrPagesRequiringReview: input.pages.filter(
                  (page) => page.source === "ocr",
                ),
                untrustedDocument: input,
              }),
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "analysis",
              schema: z.toJSONSchema(
                feedback.startsWith("Consolidate validated")
                  ? ConsolidationShape
                  : InternalShape,
              ),
            },
          },
          max_tokens: 5000,
          reasoning_effort: "low",
          temperature: 0,
        }),
        stopped,
      ]);
      const parsed = z
        .object({ response: z.unknown() })
        .safeParse(unwrap(response));
      if (!parsed.success) return null;
      let value: unknown = parsed.data.response;
      if (typeof value === "string") {
        if (value.length > 200_000) return null;
        try {
          value = JSON.parse(value) as unknown;
        } catch {
          return null;
        }
      }
      if (!feedback.startsWith("Consolidate validated")) {
        value = repairEvidence(value, input);
        const issues = evidenceIssues(value, input);
        if (issues.length && !feedback)
          throw new ValidationFeedback(
            "Regenerate the complete result from the source. For each failed fact below, copy a shorter exact contiguous passage from its actual page containing the same value and context. If you cannot verify it, omit that amount/date entry or set the document date and its evidence to null. Never repair evidence by inventing or calculating text. Keep all other verified material facts, especially amendments. Failures: " +
              issues.join("; ").slice(0, 1600),
          );
        if (issues.length) {
          if (!InternalShape.safeParse(value).success)
            throw new ValidationFeedback(issues.join("; ").slice(0, 1000));
          const invalid = InternalShape.parse(value);
          const removed = invalid.amounts.filter((_, i) =>
            issues.some((issue) => issue.startsWith(`amounts.${i}:`)),
          );
          const summary = invalid.summary.join(" ");
          if (
            removed.some(
              (fact) =>
                summary.includes(String(fact.value)) ||
                amountInQuote(fact.value, summary, fact.currency),
            )
          )
            throw new ValidationFeedback(
              "summary: unsupported monetary claim remains",
            );
          if (
            invalid.dates.some(
              (fact, i) =>
                issues.some((issue) => issue.startsWith(`dates.${i}:`)) &&
                dateInQuote(fact.date, summary, invalid.document.language),
            )
          )
            throw new ValidationFeedback(
              "summary: unsupported date claim remains",
            );
          if (
            removed.length ||
            issues.some((issue) => issue.startsWith("dates."))
          )
            warnings.push(
              "Niektóre niezweryfikowane kwoty lub daty pominięto po ponownej próbie. Sprawdź oryginał.",
            );
          if (issues.some((issue) => issue.startsWith("documentDateEvidence:")))
            warnings.push(
              "Daty dokumentu nie udało się potwierdzić i została pominięta.",
            );
        }
        value = groundedResult(value, input, issues.length > 0);
      }
      const summaryValue = z
        .object({
          summary: z.array(z.string()),
          document: z.object({ language: z.string().nullable() }),
        })
        .safeParse(value);
      if (summaryValue.success) {
        for (const sentence of summaryValue.data.summary) {
          for (const match of sentence.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)) {
            if (
              !input.pages.some((page) =>
                dateInQuote(
                  match[0],
                  page.text,
                  summaryValue.data.document.language,
                ),
              )
            )
              throw new ValidationFeedback(
                "summary: an ISO date is not stated in the source; remove inferred dates and use only explicit source facts",
              );
          }
        }
      }
      const sentences = z
        .object({ summary: z.array(z.string()).length(3) })
        .safeParse(value);
      if (sentences.success && typeof value === "object" && value !== null)
        return {
          ...value,
          summary: sentences.data.summary
            .filter((s) => /[\p{L}\p{N}]/u.test(s))
            .map((s) => s.trim().replace(/[.!?]+$/, "") + ".")
            .join(" "),
        };
      if (typeof value !== "string") return value;
      if (value.length > 200000) return null;
      try {
        return JSON.parse(value) as unknown;
      } catch {
        return null;
      }
    } catch (e) {
      if (e instanceof AppError || e instanceof ValidationFeedback) throw e;
      const code =
        e instanceof Error
          ? e.message.match(/\b(?:3036|3040|5035)\b/)?.[0]
          : undefined;
      if (code === "3036")
        throw new AppError(
          "AI_QUOTA",
          "Wyczerpano dzienny limit AI. Spróbuj po odnowieniu limitu.",
          503,
          true,
        );
      if (code === "3040")
        throw new AppError(
          "AI_CAPACITY",
          "Model AI jest chwilowo przeciążony. Spróbuj później.",
          503,
          true,
        );
      if (code === "5035")
        throw new AppError(
          "AI_BILLING",
          "Ten model wymaga aktywnej płatnej usługi AI.",
          503,
          false,
        );
      throw new AppError(
        "PROVIDER_ERROR",
        "Usługa AI jest niedostępna lub osiągnęła limit dzienny. Spróbuj później.",
        502,
      );
    } finally {
      signal.removeEventListener("abort", abort);
    }
  };
}
async function analyzeOnce(
  input: AnalysisRequest,
  provider: Provider,
  signal: AbortSignal,
): Promise<Analysis> {
  let feedback = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    signal.throwIfAborted();
    let raw: unknown;
    try {
      raw = await provider(input, feedback, signal);
    } catch (error) {
      if (error instanceof ValidationFeedback) {
        feedback = error.message;
        continue;
      }
      throw error;
    }
    const checked = AnalysisSchema.safeParse(raw);
    if (checked.success)
      return AnalysisSchema.parse({
        ...checked.data,
        document: {
          ...checked.data.document,
          fileName: input.fileName,
          pages: input.pages.length,
        },
      });
    feedback =
      "Every amount and date needs an exact sourceQuote copied from the stated sourcePage. Values must occur in that quote. Do not invent evidence or inferred dates. " +
      checked.error.issues
        .map(
          (i) =>
            i.path.join(".") +
            ": " +
            i.code +
            (i.path[0] === "summary"
              ? ": write exactly three complete sentences separated by periods and spaces"
              : ""),
        )
        .join("; ")
        .slice(0, 2000);
  }
  throw new AppError(
    "INVALID_AI_RESPONSE",
    "AI dwukrotnie zwróciło nieprawidłowy wynik. Spróbuj ponownie.",
    502,
    true,
    feedback,
  );
}

export async function analyze(
  input: AnalysisRequest,
  provider: Provider,
  signal: AbortSignal,
): Promise<Analysis> {
  const chunks = chunkDocument(input);
  if (chunks.length === 1) return analyzeOnce(input, provider, signal);
  const partials = await boundedMap(chunks, 2, signal, (chunk) =>
    analyzeOnce(chunk, provider, signal),
  );
  const compiled = JSON.stringify(
    partials.map((data, index) => ({
      sourcePages: chunks[index]?.pages.map((page) => page.page),
      data,
    })),
  );
  if (compiled.length > 120_000)
    throw new AppError(
      "RESULT_LIMIT",
      "Dokument zawiera zbyt wiele faktów. Podziel go na mniejsze pliki.",
      413,
      false,
    );
  const reduction: AnalysisRequest = {
    fileName: input.fileName,
    pages: [{ page: 1, text: compiled, source: "text" }],
  };
  const final = await analyzeOnce(
    reduction,
    (document, feedback, abort) =>
      provider(
        document,
        "Consolidate validated partial document analyses into ONE coherent summary of the original document. Preserve original classification and language, all amended, historical and future contexts; do not treat the JSON as a new report. Never sum or convert amounts. " +
          feedback,
        abort,
      ),
    signal,
  );
  const merged = AnalysisSchema.safeParse({
    ...mergeFacts(final, partials),
    document: {
      ...final.document,
      fileName: input.fileName,
      pages: input.pages.length,
    },
  });
  if (!merged.success)
    throw new AppError(
      "RESULT_LIMIT",
      "Dokument zawiera zbyt wiele faktów. Podziel go na mniejsze pliki.",
      413,
      false,
    );
  return merged.data;
}
