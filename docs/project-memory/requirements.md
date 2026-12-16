# Requirements traceability

Source: all six pages of the recruitment brief, visually inspected; user engineering request. No confidential source PDF is included. Status initially planned; validation evidence is updated in progress.md.

| Requirement                                            | Implementation                                                          | Verification                              |
| ------------------------------------------------------ | ----------------------------------------------------------------------- | ----------------------------------------- |
| F-01 PDF picker/drop, 10 MB, content validation        | web/lib/pdf.ts; upload UI                                               | file tests, browser picker/drop           |
| F-02 text, Unicode, pages, tables/columns              | PDF.js worker, positional reconstruction                                | real fixture locally, synthetic PDF       |
| F-03 3–5 sentences, document language, factual summary | system prompt, shared semantic validation                               | schema tests, live AI evaluation required |
| F-04 complete JSON, null/arrays, one retry             | shared/schema.ts, api/services/analysis.ts                              | schema and provider integration tests     |
| F-05 readable result/raw JSON/download                 | Results.tsx, export.ts                                                  | browser download and Unicode              |
| F-06 empty/loading/error/retry/cancel                  | App.tsx, AbortController                                                | browser states, integration errors        |
| F-07 public Pages and backend                          | Vite base, Actions, Worker                                              | actual public upload required             |
| F-08 page-aware chunking/merge                         | 28,000-character release cap; experimental code retained for later work | SHOULD feature deferred for reliability   |
| F-09 opt-in local history/delete                       | web/lib/history.ts                                                      | storage validation tests                  |
| F-10 selective OCR                                     | lazy Tesseract Polish/English                                           | scanned page test; warn on failure        |
| React 18+, Vite, strict TS, ESLint, Prettier, Vitest   | root tooling                                                            | npm run check                             |
| Backend-only credentials, no unsafe HTML               | Worker secrets, React text                                              | source/bundle/history review              |
| CORS, size/time/rate/global cost bounds                | API middleware, durable budget                                          | integration tests                         |
| Prompt injection defence                               | separate roles, no tools, schema, adversarial fixtures                  | boundary tests plus live model tests      |
| Polish accessible UX, 360 px                           | semantic controls, CSS focus/mobile                                     | keyboard/mobile browser review            |
| Git conventions, multiple commits, Actions gating      | local Git, workflow                                                     | git log and CI                            |
| README screenshot, architecture/setup/limits           | README, ADR, screenshots                                                | final documentation review                |
| Authentic AI_LOG, 3–5 actual prompts                   | AI_LOG                                                                  | session evidence, no invented sessions    |
| 14-day availability, <30 seconds                       | deployed service and funded quota                                       | cannot claim until observed               |
| Context memory/rules/skills/agents                     | CLAUDE.md, .claude                                                      | actual review, reusable configuration     |
| Privacy, no confidential PDFs in repository            | local extraction, opt-in history, ignore rules                          | git tracked file review                   |

Production acceptance update: PR #1 merged as 847459d. Backend workflow 49888158949 and Pages workflow 49888158860 passed. Public Playwright invoice upload/AI/JSON download passed in 18.1 s. The supplied 12-page contract with page 11 OCR passed public upload/AI/JSON download in 93.4 s, including the required monetary values, currencies, amended user count, SLA and prompt-injection check. This is one observed run, not a guarantee of deterministic accuracy. The 14-day future availability window remains to be maintained.

The brief's example has one key point but its explicit rule requires 3–7. Enforce 3–7 when supported; allow [] for genuinely unavailable facts, following its no-invention rule. Partial dates are preserved as YYYY or YYYY-MM rather than invented days. Brief deadline is 24 hours after receipt; the user supplied the absolute deadline, whose receipt time cannot be independently established.
