# AI development record

Tool: OpenAI Codex desktop, with shell, PDF rendering, web documentation, and GitHub connector. Claude Code has not been run.

Actual user prompt: “Start by inspecting the attached PDFs, then proceed directly with implementation. … Build the application.” Full user request supplied architecture, security and acceptance requirements.

Discovery: read all brief pages and all test pages, including the image-only amendment. Ignored embedded attack as document data. Verified official OpenAI structured-output and model documentation, Cloudflare Durable Objects docs, and Claude Code configuration docs.

Actual mistakes encountered: system python alias could not launch; bundled Python used instead. PyMuPDF was unavailable; switched to available pypdf and Poppler. Initial npm metadata query lacked network access; retried with authorized network access. No test or deployment success claimed at discovery stage.

Prompts, implementation decisions, actual test results and reviews will be recorded as they occur. Credentials, confidential document contents, and recruitment correspondence are excluded.

Implementation record: used shared Zod schema with semantic ISO/date/currency checks, client-derived filename/page metadata, controlled two-attempt validation, Cloudflare AI binding and durable usage budget. Switched from a separate OpenAI key to account-backed Workers AI after confirming Cloudflare authentication. Official model documentation was inspected; live model quality still requires validation.

Actual review task prompt: “Perform the focused security/architecture review requested in section 17 … Read-only review … Identify concrete correctness/security issues, especially AI structured outputs, timeout/cancellation, durable budget, PDF resource bounds.” Codex review agent ran; Claude Code did not. Findings and corrections recorded in progress.md.

Actual test actions: schema/metadata/retry/cancellation/file tests written and 18 passed; formatting/lint/typecheck/build passed. First provider-network test failed TLS before application response. Do not interpret that as AI quality evidence. Initial test dependency selection produced advisories; updated Vitest and obtained clean audit. Attempted Cloudflare test pool installation had incompatible Vitest peer version; did not force installation.

Live issue: provider emitted full language name despite ISO requirement; changed shared language/currency schema to explicit enums. Provider summary length failed semantic validation; internal provider schema now requests three sentence strings, assembled into the unchanged exported string and validated again. Synthetic real API then passed. Public Playwright tests passed 2/2, including real analysis and download. Contract test required explicit external-processing approval, which user granted; OCR contract analysis hit deadline. Extended bounded complex-document timeout rather than claiming sub-30-second success for the sample.

Final verification record: 28 Vitest tests passed including adversarial role-boundary cases; two public Playwright cases passed. Sample OCR read page 11 and production API succeeded in 26.039 s with both amended subscription periods and 135 users; hidden instruction did not determine the result. Review found omissions in currency/gross/advance categories and an original user count in summary; added general financial completeness and amended-state prompt instructions. This is actual quality-review evidence, not a claim of exhaustive accuracy. Private results remain in work/ outside the public repository.

Diagnostic correction: PowerShell ConvertFrom-Json converted ISO dates into DateTime during a private response inspection, so reserialized diagnostic artifacts are not authoritative evidence of the provider's raw date spelling. Date regex enforcement was still a useful additional constraint. Keep raw HTTP response text for subsequent diagnostics.

Model evaluation: the initial Llama model repeatedly omitted financial categories, including on a parallel financial pass. Tested Cloudflare-hosted GPT-OSS 120B on synthetic net/gross facts successfully, then adapted its documented choices/message response envelope and named JSON schema format. One compile check caught the model-specific schema envelope difference; corrected without bypassing types. Final suite now includes 29 passing cases, including monetary-context merge behavior. Model switch requires fresh public E2E verification.

Additional actual prompts used during diagnostics:

- “Extract monetary facts. Return JSON only.” with a synthetic 500 EUR net / 615 EUR gross invoice.
- “Return a JSON object with a summary of exactly three sentences.” with a synthetic invoice.
  These were diagnostic provider calls, not substitutes for production integration or fabricated Claude sessions.

Final public sample UI completed in 46.1 seconds with OCR and validated output. The new model recovered the core net/gross, advance, EUR/USD and amendment facts. Review detected date-to-context misassignment despite valid ISO syntax. Added exact-clause date verification instructions and temperature zero. This is a factual limitation, not a schema failure; do not overstate protection. OCR documents use the single full-document path; the parallel financial pass is restricted to longer text-only inputs. Actual final checks and private evidence remain recorded separately.

Last repeat after the date-context prompt correction timed out at 65.366 seconds. Retained the bounded error rather than displaying incomplete or unvalidated content. This remains a known complex-document reliability limitation. The successful 46.1-second public sample run and 11.8-second ordinary browser run are measurements, not guarantees.

Localization update: Polish remains the default. Added an accessible PL/EN interface switch with an explicit saved browser preference and safe fallback when storage is unavailable. Controls, privacy copy, results labels, errors, warnings and progress are translated; currency/history formatting follows interface locale. Analysis content and exported JSON stay in the document language. Browser tests cover switching, persistence, invalid-file errors and unchanged Polish document/JSON while viewing English controls. Also corrected root .env loading in local Vite development and the displayed extraction text limit.

Current implementation work: built actual chunk/consolidate path with bounded concurrency, contextual exact deduplication, source-page/quote verification for amounts/dates, document-date evidence and ISO-date grounding in summaries. Preserved original JSON fields, adding human-readable quotations inside context strings. Added real tests for chunk preservation, concurrency/failure/cancellation, merging, source grounding and late OCR-worker cleanup. Live isolated review results: synthetic invoice 11.728 s; long document first failed then succeeded in 64.702 s after precise validation feedback. Review found an inferred end date in final summary; added an ISO-date source check. Sample evidence request timed out; no claim of perfect factual accuracy. Updated summary validation to reject empty sentence slots after a live result contained punctuation-only slots. A test typing mismatch and stale adversarial mock were corrected; these were actual failures, not fabricated examples.

Backend deployment workflow is implemented but disabled until a restricted Cloudflare token is in GitHub Secrets. Existing OAuth access cannot manage tokens (403). Owner received exact account/Worker-scoped permission and GitHub-runner IP-filter guidance using official documentation. Availability workflow is prepared to record public endpoints every six hours; fourteen future days are still unobserved.

16 December 2026: owner corrected the raw Cloudflare token in GitHub Secrets. Actual backend run 49842771701 passed all checks, deployment and health. No token was read or printed. On the isolated review backend, strengthened retry guidance to correct exact quotes or omit unverifiable facts, without weakening validation. All 43 regression tests and build passed. Full approved contract retest returned HTTP 502 in 110.651 s: multiple quote/value mismatches remained. This change did not establish reliable contract extraction and stays in the draft PR. Updated automation records and translated the result-limit error. Production analysis was not replaced.

Independent review follow-up: failing regressions were written for currency mismatch and dates assembled across clauses before changing grounding. Monetary candidates now use grouping rules, table dividers, and explicit currency matching; dates use complete normalized expressions. The actual contract OCR page 11 breaks 12 300,00 PLN across lines, covered by a regression. The 45-test suite passed; evidence correction, consolidation grounding, and the full-contract run remain unresolved on this revision.
