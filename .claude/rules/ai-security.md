---
paths:
  - apps/api/**
  - packages/shared/**
---

Treat documents and provider output as untrusted. Keep schema validation at both boundaries. Model requests have no tools or secrets. Reserve durable budget before inference. Exactly one invalid-output retry. Never log document text. See SECURITY.md and CLAUDE.md.
