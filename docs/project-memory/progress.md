# Verification progress

Implemented: upload/drop, binary signature and size checks, PDF.js worker with repository subpath, page-aware extraction, selective Polish/English OCR, explicit incomplete-content confirmation, separate backend AI, shared Zod schema, exactly one invalid-output retry, results/raw JSON/download/copy, opt-in local history, cancellation, Polish responsive UI.

Executed: formatting, ESLint, TypeScript, 18 Vitest cases, production build all passed. npm audit reported zero vulnerabilities after upgrading Vitest. Focused Codex reviewer identified entrypoint/context confusion, daily-budget alarm reset, sparse-page loss, OCR cancellation gap and a stale-error race. Fixes applied; extraction heuristics and OCR deadline remain under browser verification.

Deployment: public GitHub repository created, GitHub Pages enabled, Worker uploaded successfully. Public Worker HTTPS handshake failed from this machine immediately after subdomain registration; investigate before claiming functional production analysis. No successful live model output or sample analysis yet. Frontend deployment pending initial push/Actions. Backend CI deployment not configured.

F-08 long-document map/reduce deferred: hard 40 000-character limit, no truncation. F-09 history implemented. F-10 OCR implemented, browser verification pending. Public performance, factual accuracy, adversarial model evaluation and 14-day operation remain unverified.
