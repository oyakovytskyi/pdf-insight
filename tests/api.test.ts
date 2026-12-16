import { it, expect, vi } from "vitest";
vi.mock("cloudflare:workers", () => ({ DurableObject: class {} }));
import { handle, boundedBody, type Env } from "../apps/api/src/index";
const env: Env = {
  AI: {} as Ai,
  ALLOWED_ORIGIN: "https://demo.example",
  DAILY_LIMIT: "3",
  BUDGET: {} as DurableObjectNamespace<import("../apps/api/src/index").Budget>,
};
it("rejects foreign origins without CORS approval", async () => {
  const r = await handle(
    new Request("https://api.example/api/v1/analyze", {
      method: "POST",
      headers: { Origin: "https://evil.example" },
    }),
    env,
  );
  expect(r.status).toBe(403);
  expect(r.headers.has("Access-Control-Allow-Origin")).toBe(false);
});
it("preflight permits only intended method/header", async () => {
  const r = await handle(
    new Request("https://api.example/api/v1/analyze", {
      method: "OPTIONS",
      headers: { Origin: env.ALLOWED_ORIGIN },
    }),
    env,
  );
  expect(r.status).toBe(204);
  expect(r.headers.get("Access-Control-Allow-Methods")).toBe("POST, OPTIONS");
});
it("rejects oversized declared bodies before reading", async () => {
  await expect(
    boundedBody(
      new Request("https://api.example", {
        method: "POST",
        headers: { "Content-Length": "9999999" },
        body: "{}",
      }),
    ),
  ).rejects.toMatchObject({ status: 413 });
});
it("rejects malformed JSON", async () => {
  await expect(
    boundedBody(
      new Request("https://api.example", { method: "POST", body: "bad" }),
    ),
  ).rejects.toMatchObject({ status: 400 });
});
it("enforces durable limiter before provider", async () => {
  const provider = vi.fn();
  const r = await handle(
    new Request("https://api.example/api/v1/analyze", {
      method: "POST",
      headers: {
        Origin: env.ALLOWED_ORIGIN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fileName: "x.pdf",
        pages: [{ page: 1, text: "Valid content", source: "text" }],
      }),
    }),
    env,
    { provider, reserve: async () => false },
  );
  expect(r.status).toBe(429);
  expect(provider).not.toHaveBeenCalled();
});
