import { z } from "zod";
import {
  ResponseSchema,
  type AnalysisResponse,
} from "../../../../packages/shared/schema";
const schema = z
  .array(
    z.object({ id: z.string(), savedAt: z.string(), result: ResponseSchema }),
  )
  .max(5);
export type HistoryEntry = z.infer<typeof schema>[number];
const key = "pdf-insight-history-v1";
export function readHistory(): HistoryEntry[] {
  try {
    const result = schema.safeParse(
      JSON.parse(localStorage.getItem(key) ?? "[]"),
    );
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}
export function writeHistory(entries: HistoryEntry[]): void {
  localStorage.setItem(key, JSON.stringify(schema.parse(entries.slice(0, 5))));
}
export function addHistory(
  result: AnalysisResponse,
  entries: HistoryEntry[],
): HistoryEntry[] {
  const next = [
    { id: crypto.randomUUID(), savedAt: new Date().toISOString(), result },
    ...entries,
  ].slice(0, 5);
  writeHistory(next);
  return next;
}
export function clearHistory(): void {
  localStorage.removeItem(key);
}
