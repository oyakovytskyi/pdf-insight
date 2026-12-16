import {
  ResponseSchema,
  ErrorSchema,
  type AnalysisRequest,
  type AnalysisResponse,
} from "../../../../packages/shared/schema";
export async function requestAnalysis(
  input: AnalysisRequest,
  signal: AbortSignal,
): Promise<AnalysisResponse> {
  const base = import.meta.env.VITE_API_URL as string | undefined;
  if (!base)
    throw new Error(
      "Usługa analizy nie została jeszcze skonfigurowana. Spróbuj później.",
    );
  const response = await fetch(`${base.replace(/\/$/, "")}/api/v1/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal: AbortSignal.any([
      signal,
      AbortSignal.timeout(
        input.pages.reduce((sum, page) => sum + page.text.length, 0) > 28_000 ||
          input.pages.some((page) => page.source === "ocr")
          ? 190_000
          : 70_000,
      ),
    ]),
  });
  const raw: unknown = await response.json();
  if (!response.ok) {
    const error = ErrorSchema.safeParse(raw);
    throw new Error(
      error.success
        ? error.data.error.message
        : "Nie udało się połączyć z usługą analizy.",
    );
  }
  const parsed = ResponseSchema.safeParse(raw);
  if (!parsed.success)
    throw new Error("Otrzymano nieprawidłowy wynik. Spróbuj ponownie.");
  if (
    parsed.data.data.document.fileName !== input.fileName ||
    parsed.data.data.document.pages !== input.pages.length
  )
    throw new Error(
      "Wynik nie odpowiada wybranemu dokumentowi. Spróbuj ponownie.",
    );
  return parsed.data;
}
