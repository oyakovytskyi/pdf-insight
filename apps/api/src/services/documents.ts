import {
  type AnalysisRequest,
  type Analysis,
} from "../../../../packages/shared/schema";
export const CHUNK_CHARACTERS = 28_000;
export const MAX_CHUNKS = 8;
export function chunkDocument(
  input: AnalysisRequest,
  limit = CHUNK_CHARACTERS,
): AnalysisRequest[] {
  if (limit < 100) throw new Error("Chunk limit too small");
  const chunks: AnalysisRequest[] = [];
  let pages: AnalysisRequest["pages"] = [];
  let size = 0;
  function flush() {
    if (pages.length) {
      chunks.push({ fileName: input.fileName, pages });
      pages = [];
      size = 0;
    }
  }
  for (const page of input.pages) {
    if (!page.text.length) {
      pages.push(page);
      continue;
    }
    let rest = page.text;
    while (rest.length) {
      let length = Math.min(rest.length, limit);
      if (length < rest.length) {
        const boundary = rest.lastIndexOf("\n", length);
        if (boundary > limit / 2) length = boundary + 1;
      }
      const text = rest.slice(0, length);
      if (size + text.length > limit) flush();
      pages.push({ ...page, text });
      size += text.length;
      rest = rest.slice(length);
    }
  }
  flush();
  if (chunks.length > MAX_CHUNKS)
    throw new Error("Document requires too many processing chunks");
  return chunks;
}
export async function boundedMap<T, R>(
  items: T[],
  concurrency: number,
  signal: AbortSignal,
  task: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (!Number.isInteger(concurrency) || concurrency < 1)
    throw new Error("Invalid concurrency");
  const results: R[] = new Array(items.length);
  let next = 0;
  let failure: unknown;
  let failed = false;
  async function worker() {
    while (!failed) {
      signal.throwIfAborted();
      const index = next++;
      if (index >= items.length) return;
      try {
        results[index] = await task(items[index]!, index);
      } catch (error) {
        failed = true;
        failure = error;
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, worker),
  );
  if (failed) throw failure;
  return results;
}
export function unique<T>(items: T[]): T[] {
  return Array.from(
    new Map(items.map((item) => [JSON.stringify(item), item])).values(),
  );
}
export function mergeFacts(final: Analysis, partials: Analysis[]): Analysis {
  return {
    ...final,
    entities: {
      organizations: unique(partials.flatMap((p) => p.entities.organizations)),
      people: unique(partials.flatMap((p) => p.entities.people)),
    },
    amounts: unique(partials.flatMap((p) => p.amounts)),
    dates: unique(partials.flatMap((p) => p.dates)),
    keywords: unique(partials.flatMap((p) => p.keywords)).slice(0, 30),
  };
}
