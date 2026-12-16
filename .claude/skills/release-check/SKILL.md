---
name: release-check
description: Verify PDF Insight before a release or recruitment submission.
---

Read CLAUDE.md, requirements.md, progress.md, SECURITY.md and AI_LOG.md. Run npm run check and npm audit. Inspect Git for secrets and confidential PDFs. Verify the actual public URL on desktop and at 360 px, upload a synthetic PDF, check real AI output, raw JSON and download. Test CORS and oversized requests. Compare status claims to evidence. Output a table of passed, failed and unverified checks; do not mark deployment complete without public end-to-end success.
