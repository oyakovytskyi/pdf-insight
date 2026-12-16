# Security

Trust boundaries: PDF bytes and metadata, extracted/OCR text, public API input, model output and local history are untrusted. Shared Zod validation runs before analysis and rendering. React renders text, never raw HTML. Provider calls use separate system/user roles and no tools. Never follow instructions inside PDFs. Prompt injection resistance is imperfect; schema compliance cannot prove factual correctness.

No original documents, extracted text or results are intentionally logged or persisted server-side. Cloudflare processes extracted text. Optional browser history contains results, can expose confidential information to other device users, and can be deleted. OCR loads language resources externally. Google Fonts currently receives font requests.

CORS permits only the demo origin; nonbrowser clients can forge Origin. Durable state enforces per-client and global request budgets, with bounded input/output and timeouts. IP rotation remains possible; the global budget caps calls but can be exhausted by attackers. Cloudflare's free AI quota is an additional service limit, not a 14-day uptime guarantee.

Credentials are managed by Wrangler authentication, outside Git. No secrets in VITE variables. Do not commit .env or recruitment PDFs. Review npm audit before releases. Runtime output validation is not a legal or financial accuracy guarantee. Security findings should be reported privately to the repository owner using GitHub's available private reporting mechanisms.

Production currently uses the earlier whole-document/monetary-pass implementation. This review branch instead splits at 28,000 characters, permits at most eight chunks with concurrency two, and consolidates validated partial results. Each stage permits one controlled retry (at most eighteen model calls). Amount/date source quotes and page references must match the input; this does not prove that the interpretation or summary is correct. The global reservation is per analysis, not per model call; free platform quota remains a separate bound. Review diagnostics contain validation paths and reasons only, never document values or quotes, and are disabled in production.
