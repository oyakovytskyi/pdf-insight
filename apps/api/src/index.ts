import { DurableObject } from "cloudflare:workers";
import {
  RequestSchema,
  MAX_BODY,
  ResponseSchema,
} from "../../../packages/shared/schema";
import {
  analyze,
  AppError,
  cloudflareProvider,
  type Provider,
} from "./services/analysis";

export interface Env {
  AI: Ai;
  REVIEW?: string;
  ALLOWED_ORIGIN: string;
  DAILY_LIMIT: string;
  BUDGET: DurableObjectNamespace<Budget>;
}
export class Budget extends DurableObject<Env> {
  async reserve(client: string, limit: number): Promise<boolean> {
    return this.ctx.storage.transaction(async (txn) => {
      const now = Date.now();
      const day = new Date(now).toISOString().slice(0, 10);
      const total = await txn.get<{ day: string; count: number }>("total");
      const user = await txn.get<{ until: number; count: number }>(client);
      const count = total?.day === day ? total.count : 0;
      const recent =
        user && user.until > now ? user : { until: now + 60_000, count: 0 };
      if (count >= limit || recent.count >= 3) return false;
      await txn.put("total", { day, count: count + 1 });
      await txn.put(client, { until: recent.until, count: recent.count + 1 });
      if (!(await txn.getAlarm())) await txn.setAlarm(now + 86_400_000);
      return true;
    });
  }
  async alarm() {
    const entries = await this.ctx.storage.list<{ until?: number }>();
    for (const [key, value] of entries) {
      if (key !== "total" && value.until && value.until <= Date.now())
        await this.ctx.storage.delete(key);
    }
    await this.ctx.storage.setAlarm(Date.now() + 86400000);
  }
}
export async function boundedBody(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > MAX_BODY)
    throw new AppError(
      "TOO_LARGE",
      "Dokument przekracza limit przetwarzania.",
      413,
      false,
    );
  const reader = request.body?.getReader();
  if (!reader)
    throw new AppError("INVALID_REQUEST", "Brak treści dokumentu.", 400, false);
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) {
        await reader.cancel();
        throw new AppError(
          "TOO_LARGE",
          "Dokument przekracza limit przetwarzania.",
          413,
          false,
        );
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    try {
      return JSON.parse(body) as unknown;
    } catch {
      throw new AppError(
        "INVALID_REQUEST",
        "Nieprawidłowe dane żądania.",
        400,
        false,
      );
    }
  } finally {
    reader.releaseLock();
  }
}
export async function handle(
  request: Request,
  env: Env,
  dependencies?: { provider: Provider; reserve: () => Promise<boolean> },
): Promise<Response> {
  const origin = request.headers.get("origin");
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Origin",
  });
  if (origin === env.ALLOWED_ORIGIN)
    headers.set("Access-Control-Allow-Origin", origin);
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status, headers });
  try {
    const path = new URL(request.url).pathname;
    if (path === "/health" && request.method === "GET")
      return json(
        { status: env.AI ? "ready" : "unconfigured" },
        env.AI ? 200 : 503,
      );
    if (origin !== env.ALLOWED_ORIGIN)
      throw new AppError(
        "FORBIDDEN",
        "Niedozwolone źródło żądania.",
        403,
        false,
      );
    if (path !== "/api/v1/analyze")
      throw new AppError("NOT_FOUND", "Nie znaleziono zasobu.", 404, false);
    if (request.method === "OPTIONS") {
      headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
      headers.set("Access-Control-Max-Age", "600");
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== "POST")
      throw new AppError("METHOD", "Niedozwolona metoda.", 405, false);
    if (
      !request.headers
        .get("content-type")
        ?.toLowerCase()
        .startsWith("application/json")
    )
      throw new AppError("CONTENT_TYPE", "Wymagany format JSON.", 415, false);
    const parsed = RequestSchema.safeParse(await boundedBody(request));
    if (!parsed.success)
      throw new AppError(
        "INVALID_REQUEST",
        "Dokument jest pusty, zbyt długi lub ma nieprawidłową strukturę.",
        400,
        false,
      );
    if (!env.AI)
      throw new AppError(
        "CONFIGURATION",
        "Usługa AI wymaga konfiguracji przez administratora.",
        503,
        false,
      );
    const limit = Number(env.DAILY_LIMIT);
    if (!Number.isInteger(limit) || limit < 1 || limit > 1000)
      throw new AppError(
        "CONFIGURATION",
        "Nieprawidłowa konfiguracja usługi.",
        503,
        false,
      );
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(
        `${new Date().toISOString().slice(0, 10)}:${request.headers.get("CF-Connecting-IP") ?? "local"}`,
      ),
    );
    const client = Array.from(new Uint8Array(hash), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    const allowed = dependencies
      ? await dependencies.reserve()
      : await env.BUDGET.get(env.BUDGET.idFromName("global")).reserve(
          client,
          limit,
        );
    if (!allowed) {
      headers.set("Retry-After", "60");
      throw new AppError(
        "RATE_LIMIT",
        "Osiągnięto limit analiz. Spróbuj później.",
        429,
      );
    }
    const start = Date.now();
    const signal = AbortSignal.any([
      request.signal,
      AbortSignal.timeout(
        parsed.data.pages.reduce((sum, page) => sum + page.text.length, 0) >
          28_000 || parsed.data.pages.some((page) => page.source === "ocr")
          ? 180_000
          : 65_000,
      ),
    ]);
    const warnings = parsed.data.pages
      .filter((p) => p.source === "unread")
      .map(
        (p) =>
          `Strona ${p.page}: brak odczytanej treści. Wynik może nie uwzględniać istotnych informacji.`,
      );
    const data = await analyze(
      parsed.data,
      dependencies?.provider ?? cloudflareProvider(env.AI, warnings),
      signal,
    );
    if (parsed.data.pages.some((p) => p.source === "ocr"))
      warnings.push(
        "Część tekstu pochodzi z OCR. Sprawdź liczby, daty i nazwy w oryginale.",
      );
    return json(
      ResponseSchema.parse({ data, warnings, durationMs: Date.now() - start }),
    );
  } catch (error) {
    const known =
      error instanceof AppError
        ? error
        : error instanceof DOMException
          ? new AppError(
              "TIMEOUT",
              "Analiza została przerwana lub przekroczyła limit czasu.",
              504,
            )
          : new AppError(
              "INTERNAL",
              "Nie udało się wykonać analizy. Spróbuj ponownie.",
              500,
            );
    return json(
      {
        error: {
          code: known.code,
          message: known.message,
          retryable: known.retryable,
          ...(env.REVIEW === "true" ? { diagnostics: known.diagnostics } : {}),
        },
      },
      known.status,
    );
  }
}
export default {
  fetch(request: Request, env: Env) {
    return handle(request, env);
  },
};
