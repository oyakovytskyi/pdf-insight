import { z } from "zod";
import {
  AnalysisShape,
  AnalysisSchema,
  type AnalysisRequest,
  type Analysis,
} from "../../../../packages/shared/schema";
import { SYSTEM_PROMPT } from "../prompts/system";
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 502,
    public retryable = true,
  ) {
    super(message);
  }
}
export type Provider = (
  input: AnalysisRequest,
  feedback: string,
  signal: AbortSignal,
) => Promise<unknown>;
export function cloudflareProvider(ai: Ai): Provider {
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
        ai.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
          messages: [
            {
              role: "system",
              content:
                SYSTEM_PROMPT +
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
            json_schema: z.toJSONSchema(
              AnalysisShape.extend({
                summary: z.array(z.string()).length(3),
                amounts: AnalysisShape.shape.amounts.max(25),
                dates: AnalysisShape.shape.dates.max(20),
              }),
            ),
          },
          max_tokens: 3000,
          temperature: 0.1,
        }),
        stopped,
      ]);
      const parsed = z.object({ response: z.unknown() }).safeParse(response);
      if (!parsed.success) return null;
      let value: unknown = parsed.data.response;
      if (typeof value === "string") {
        try {
          value = JSON.parse(value) as unknown;
        } catch {
          return null;
        }
      }
      const sentences = z
        .object({ summary: z.array(z.string()).length(3) })
        .safeParse(value);
      if (sentences.success && typeof value === "object" && value !== null)
        return {
          ...value,
          summary: sentences.data.summary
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
      if (e instanceof AppError) throw e;
      throw new AppError(
        "PROVIDER_ERROR",
        "Usługa AI jest niedostępna lub osiągnęła limit dzienny. Spróbuj później.",
      );
    } finally {
      signal.removeEventListener("abort", abort);
    }
  };
}
export async function analyze(
  input: AnalysisRequest,
  provider: Provider,
  signal: AbortSignal,
): Promise<Analysis> {
  let feedback = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    signal.throwIfAborted();
    const raw = await provider(input, feedback, signal);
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
    feedback = checked.error.issues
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
  );
}
