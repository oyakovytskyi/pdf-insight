# AI development record

Tool: OpenAI Codex desktop, with shell, PDF rendering, web documentation, and GitHub connector. Claude Code has not been run.

Actual user prompt: “Start by inspecting the attached PDFs, then proceed directly with implementation. … Build the application.” Full user request supplied architecture, security and acceptance requirements.

Discovery: read all brief pages and all test pages, including the image-only amendment. Ignored embedded attack as document data. Verified official OpenAI structured-output and model documentation, Cloudflare Durable Objects docs, and Claude Code configuration docs.

Actual mistakes encountered: system python alias could not launch; bundled Python used instead. PyMuPDF was unavailable; switched to available pypdf and Poppler. Initial npm metadata query lacked network access; retried with authorized network access. No test or deployment success claimed at discovery stage.

Prompts, implementation decisions, actual test results and reviews will be recorded as they occur. Credentials, confidential document contents, and recruitment correspondence are excluded.
