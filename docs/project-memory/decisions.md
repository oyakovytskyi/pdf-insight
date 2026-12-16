# Architecture decisions

1. Static React on GitHub Pages requires a separate Worker for trusted validation and AI access. No server runtime is assumed on Pages.
2. Browser extraction preserves original PDF privacy and page boundaries. Extracted text is still disclosed to Cloudflare for inference; the UI explains this before analysis.
3. Cloudflare Workers AI was selected because authenticated deployment and inference are available in the user's account. Llama 3.3 70B supports JSON mode. Schema-constrained generation is followed by runtime and semantic checks. Internal summary sentences are assembled into the unchanged brief schema.
4. Durable Objects provide serialized cross-instance budget enforcement. CORS is a browser control and not authentication. Free quota exhaustion can still interrupt the demo.
5. OCR is selective and lazy, bounded to five sparse pages. Mixed pages and complex reading order remain limitations. Unknown coverage is explicit.
6. Long-document reduction is deferred. Rejecting documents beyond 40,000 characters is honest and bounded; no silent truncation. Full-document analysis preserves amendments and original context within the limit.

Official references consulted during implementation:

- https://developers.cloudflare.com/workers-ai/features/json-mode/
- https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://code.claude.com/docs/en/skills
- https://code.claude.com/docs/en/sub-agents
