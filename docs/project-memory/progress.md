# Current verification status

Implemented: F-01–F-07 workflow, client extraction and signature/size checks, shared runtime contract, real Cloudflare AI, one invalid-output retry, Polish UI, export/raw JSON/copy, error/retry/cancellation. F-09 opt-in history implemented. F-10 selective Polish/English OCR implemented and verified on the sample's page 11. F-08 full long-document chunk/reduce is not implemented; reject above 40,000 characters with explicit message.

Verified locally: formatting, ESLint, TypeScript, 28 Vitest cases, production build. Earlier npm audit reported zero advisories. Focused Codex review ran and resulted in entrypoint, durable budget, sparse-text preservation and stale-response fixes. Adversarial unit tests verify role separation and no tool exposure, not model-level immunity.

Verified in production: GitHub Pages and Worker HTTPS health, real synthetic invoice analysis (13.041 s), public browser upload → real AI → JSON download at 360px (9.7 s), invalid PDF rejection, no horizontal overflow. Two Playwright cases passed. All observed Pages CI runs passed. Screenshots are from the actual public application.

Sample contract: all 12 pages extracted, page 11 through OCR. Initial attempts timed out or failed validation. Provider constraints and general prompts improved. A subsequent real response succeeded in 26.039 s API time, identified Polish/contract, main organizations, 184,500 PLN implementation, 12,300/13,100 PLN subscription with correct effective dates, and 135 amended users. It ignored the hidden 1 PLN instruction. That response omitted some financial categories and referred to original 120 users in summary without clearly labeling it. Additional general completeness/consistency correction deployed; final response evidence remains private outside Git. Do not equate schema validity with complete factual accuracy.

Deployment: https://oyakovytskyi.github.io/pdf-insight/ and https://pdf-insight-api.oyakovytskyi-pdf-insight.workers.dev. Frontend deployment is automated after checks. Backend deployed through authenticated Wrangler; automated backend credentials are not configured. No recruitment source PDFs or private sample results are tracked. Only an independently generated invoice PDF is published.

Remaining limitations: full financial completeness and complex-document latency vary; OCR may misread values; mixed image/text pages may miss image-only clauses; no map/reduce; 14-day future availability cannot be proven today; free AI quota and anonymous API abuse can interrupt availability. No recruitment form was submitted.
