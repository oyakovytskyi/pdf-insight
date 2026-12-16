import { cancellable } from "./cancellation";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import type { TextItem } from "pdfjs-dist/types/src/display/api";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  MAX_PAGES,
  MAX_TEXT,
  type AnalysisRequest,
} from "../../../../packages/shared/schema";
import { validateFile } from "./file";
GlobalWorkerOptions.workerSrc = workerUrl;
export function reconstruct(items: TextItem[]): string {
  // PDF producer order is retained for separate columns; positional gaps retain table cells.
  let previous: TextItem | undefined;
  return items
    .map((item) => {
      const gap =
        previous &&
        Math.abs((item.transform[5] ?? 0) - (previous.transform[5] ?? 0)) > 3
          ? "\n"
          : previous &&
              (item.transform[4] ?? 0) >
                (previous.transform[4] ?? 0) + previous.width + 12
            ? " | "
            : "";
      previous = item;
      return gap + item.str + (item.hasEOL ? "\n" : "");
    })
    .join("")
    .normalize("NFC");
}
export async function extractPdf(
  file: File,
  signal: AbortSignal,
  progress: (message: string) => void,
  ocr: boolean,
): Promise<AnalysisRequest> {
  await validateFile(file);
  signal.throwIfAborted();
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
    useSystemFonts: true,
    stopAtErrors: true,
    maxImageSize: 16_000_000,
  });
  const stop = () => {
    void task.destroy();
  };

  const deadline = AbortSignal.timeout(90_000);
  const combined = AbortSignal.any([signal, deadline]);
  let ocrWorker:
    | Awaited<ReturnType<(typeof import("tesseract.js"))["createWorker"]>>
    | undefined;
  const abortAll = () => {
    stop();
    void ocrWorker?.terminate();
  };
  combined.addEventListener("abort", abortAll, { once: true });
  try {
    const pdf = await cancellable(task.promise, combined);
    if (pdf.numPages > MAX_PAGES)
      throw new Error(`Dokument ma zbyt wiele stron. Limit: ${MAX_PAGES}.`);
    const pages: AnalysisRequest["pages"] = [];
    let total = 0;
    let ocrPages = 0;
    for (let page = 1; page <= pdf.numPages; page++) {
      combined.throwIfAborted();
      progress(`Odczyt tekstu · strona ${page} z ${pdf.numPages}`);
      const source = await pdf.getPage(page);
      const content = await source.getTextContent();
      if (content.items.length > 50_000)
        throw new Error(
          "Strona jest zbyt złożona do bezpiecznego przetworzenia.",
        );
      let text = reconstruct(
        content.items.filter((item): item is TextItem => "str" in item),
      );
      let kind: AnalysisRequest["pages"][number]["source"] =
        text.trim().length < 40 ? "unread" : "text";
      if (kind === "unread" && ocr && ocrPages < 5) {
        ocrPages++;
        progress(`Rozpoznawanie skanu · strona ${page} (może potrwać dłużej)`);
        if (!ocrWorker) {
          const { createWorker } = await import("tesseract.js");
          ocrWorker = await cancellable(
            createWorker("pol+eng"),
            combined,
            (worker) => {
              void worker.terminate();
            },
          );
        }
        combined.throwIfAborted();
        const viewport = source.getViewport({ scale: 1.6 });
        if (viewport.width * viewport.height > 8_000_000)
          throw new Error("Skan ma zbyt dużą rozdzielczość.");
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext("2d");
        if (!context)
          throw new Error("Przeglądarka nie obsługuje odczytu skanu.");
        await source.render({ canvasContext: context, viewport }).promise;
        const worker = ocrWorker;
        const abortOCR = () => {
          void worker.terminate();
        };
        signal.addEventListener("abort", abortOCR, { once: true });
        try {
          const result = await cancellable(worker.recognize(canvas), combined);
          text = result.data.text;
          kind =
            result.data.confidence >= 45 && text.trim().length >= 40
              ? "ocr"
              : "unread";
        } finally {
          signal.removeEventListener("abort", abortOCR);
          canvas.width = 0;
          canvas.height = 0;
        }
      }
      // Do not send unreliable scraps as an authoritative transcription.
      // Preserve sparse text; the unread marker warns about incomplete coverage.
      total += text.length;
      if (total > MAX_TEXT)
        throw new Error(
          "Dokument przekracza limit 120 000 znaków. Podziel go na mniejsze pliki. Nic nie zostało wysłane.",
        );
      pages.push({ page, text, source: kind });
      source.cleanup();
    }
    if (!pages.some((p) => p.text.trim()))
      throw new Error(
        "Nie odczytano tekstu. Włącz OCR dla skanów lub wybierz PDF z warstwą tekstową.",
      );
    return { fileName: file.name, pages };
  } catch (error) {
    if (signal.aborted) throw new DOMException("Przerwano", "AbortError");
    if (error instanceof Error && error.name === "PasswordException")
      throw new Error(
        "Dokument jest chroniony hasłem. Wybierz odblokowaną kopię.",
      );
    if (error instanceof Error && /InvalidPDF|MissingPDF/.test(error.name))
      throw new Error("Plik PDF jest uszkodzony lub nie można go odczytać.");
    throw error;
  } finally {
    combined.removeEventListener("abort", abortAll);
    await ocrWorker?.terminate();
    await task.destroy();
  }
}
