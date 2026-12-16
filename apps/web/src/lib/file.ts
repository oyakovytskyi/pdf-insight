import { MAX_FILE_BYTES } from "../../../../packages/shared/schema";
export async function validateFile(file: File): Promise<void> {
  if (file.size === 0)
    throw new Error("Plik jest pusty. Wybierz dokument PDF.");
  if (file.size > MAX_FILE_BYTES)
    throw new Error("Plik jest zbyt duży. Maksymalny rozmiar to 10 MB.");
  if (!file.name.toLowerCase().endsWith(".pdf"))
    throw new Error("Wybierz plik z rozszerzeniem .pdf.");
  const signature = new TextDecoder().decode(
    await file.slice(0, 5).arrayBuffer(),
  );
  if (signature !== "%PDF-")
    throw new Error("Zawartość pliku nie jest dokumentem PDF.");
}
export function safeFilename(name: string): string {
  return (
    (name
      .replace(/\.pdf$/i, "")
      .replace(/[^\p{L}\p{N}._-]+/gu, "_")
      .replace(/^\.+/, "")
      .slice(0, 100) || "dokument") + ".json"
  );
}
