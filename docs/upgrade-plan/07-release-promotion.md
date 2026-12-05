# Item 7: Release to uat and prod

**Area:** release · **Depends on:** items 3–6 merged into `dev` and verified · **Process:** [`docs/release-process.md`](../release-process.md)

## Steps

1. **Verify on `dev`:** every item's PR is merged, the `dev` Build & Deploy run is green, and the app has been checked by hand.
2. **Promote to `uat`:** cherry-pick the merged commits from `dev` into `uat` in order (squash merges keep this to one commit per item), then verify the `uat` pipeline and test there.
3. **Release to `prod`:** branch `release/vX.Y.Z` from `prod`, cherry-pick from `uat`, open a PR into `prod`, merge, then tag `vX.Y.Z`. The production deploy waits for approval.

## Before the first public prod deploy

- [ ] Prod configuration sets `REQUIRE_USER_API_KEY=true` and no longer injects the server's provider keys.
- [ ] Request rate limiting (nginx `limit_req`) and a global concurrency cap on extraction are in place (see the [polish backlog](08-polish-backlog.md)).
- [ ] Upload retention is decided: on a public site, stored documents need a retention limit or `PERSIST_UPLOADS=false`.
- [ ] The "Local development only · No authentication · Not for public deployment" copy in the UI and README is updated for the public launch.
- [ ] A Kubernetes cluster is connected and the repository variable `K8S_DEPLOY_ENABLED` is set to `true` (deploy jobs are skipped until then).
- [ ] Decide whether `/docs` (Swagger) stays public.

## Done when

- `uat` and `prod` run the release and the tag is pushed.
- This folder (`docs/upgrade-plan/`) is deleted in a final docs PR.
