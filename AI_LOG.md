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
