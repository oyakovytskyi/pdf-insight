# Backend automation setup

The checked deployment workflow is `.github/workflows/backend.yml`. It is deliberately inactive until the repository variable BACKEND_AUTODEPLOY is true. Current local Wrangler OAuth can deploy but cannot create or manage API tokens (verified HTTP 403). Do not copy its broad local sign-in credential into GitHub.

1. In Cloudflare, create a token using the Edit Cloudflare Workers template, restricted to this account. Retain only permissions needed for this Worker with its AI and Durable Object bindings. Never publish or paste the token in source/chat.
2. Add the token as GitHub Actions secret CLOUDFLARE_API_TOKEN in this repository or its backend-production environment.
3. Set repository Actions variable BACKEND_AUTODEPLOY=true.
4. Run Deploy backend manually once and verify the actual successful run. Future changes to API/shared schema/config trigger deployment after all checks.

Official deployment guidance: https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/

Account ID is public configuration; it is not an authentication credential. Credentials should be revocable and rotated via the providers' secure settings. A scoped token and a successful workflow run are still required before backend automation can be marked operational.
