# Security

Trust boundaries: PDF bytes and metadata, extracted/OCR text, public API input, model output and local history are untrusted. Shared Zod validation runs before analysis and rendering. React renders text, never raw HTML. Provider calls use separate system/user roles and no tools. Never follow instructions inside PDFs. Prompt injection resistance is imperfect; schema compliance cannot prove factual correctness.

No original documents, extracted text or results are intentionally logged or persisted server-side. Cloudflare processes extracted text. Optional browser history contains results, can expose confidential information to other device users, and can be deleted. OCR loads language resources externally. Google Fonts currently receives font requests.

CORS permits only the demo origin; nonbrowser clients can forge Origin. Durable state enforces per-client and global request budgets, with bounded input/output and timeouts. IP rotation remains possible; the global budget caps calls but can be exhausted by attackers. Cloudflare's free AI quota is an additional service limit, not a 14-day uptime guarantee.

Credentials are managed by Wrangler authentication, outside Git. No secrets in VITE variables. Do not commit .env or recruitment PDFs. Review npm audit before releases. Runtime output validation is not a legal or financial accuracy guarantee. Security findings should be reported privately to the repository owner using GitHub's available private reporting mechanisms.

The release caps extracted text at 28,000 characters, which keeps the public pipeline on a single AI pass. Experimental chunk/consolidation code remains in the repository but is unreachable through the validated public request schema. Each model response gets at most one retry. Monetary/date evidence is checked against original pages; unsupported optional facts are removed with a warning after retry. Exact numeric/source matching cannot prove contextual or legal correctness. The global reservation is per analysis; provider quotas remain a separate bound. Review diagnostics contain validation paths and reasons only, never document values or quotes, and are disabled in production.
