import { it, expect, vi } from "vitest";
import { cancellable } from "../apps/web/src/lib/cancellation";
it("returns cancellation promptly and cleans late worker creation", async () => {
  let complete!: (worker: { terminate: () => void }) => void;
  const worker = { terminate: vi.fn() };
  const operation = new Promise<{ terminate: () => void }>((resolve) => {
    complete = resolve;
  });
  const c = new AbortController();
  const result = cancellable(operation, c.signal, (value) => value.terminate());
  c.abort();
  await expect(result).rejects.toMatchObject({ name: "AbortError" });
  complete(worker);
  await operation;
  await Promise.resolve();
  expect(worker.terminate).toHaveBeenCalledOnce();
});
it("propagates failure and successful results", async () => {
  await expect(
    cancellable(Promise.resolve(42), new AbortController().signal),
  ).resolves.toBe(42);
  await expect(
    cancellable(
      Promise.reject(new Error("OCR failed")),
      new AbortController().signal,
    ),
  ).rejects.toThrow("OCR failed");
});
