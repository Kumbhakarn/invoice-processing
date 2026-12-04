# Release process: dev → uat → prod

```
feature/*  ──PR (squash)──►  dev  ──cherry-pick──►  uat  ──cherry-pick──►  release/vX.Y.Z  ──PR──►  prod  ──tag vX.Y.Z──►  PROD
                              │                      │                                                       │
                              ▼                      ▼                                                       ▼
                         DEV deploy             UAT deploy                                      PROD deploy (after your approval)
```

| Branch | What it is | Gets code by | Deploys |
|---|---|---|---|
| `feature/*` | Your work in progress | You commit | Nothing (CI runs on its PR) |
| `dev` | Integration | Squash-merged PRs from `feature/*` | DEV, on every push |
| `uat` | Testing / sign-off | Cherry-picks from `dev` | UAT, on every push |
| `release/vX.Y.Z` | One prod release being prepared | Branched from `prod`, cherry-picks from `uat` | Nothing (CI runs on its PR) |
| `prod` | Exactly what is live | PR from `release/*` | PROD, when you push a `vX.Y.Z` tag |

Image tags in `ghcr.io/kumbhakarn/docextract-backend` and `docextract-frontend`:

| Environment | Exact tag | Moving tag |
|---|---|---|
| DEV | `dev-<7-char sha>` | `dev` |
| UAT | `uat-<7-char sha>` | `uat` |
| PROD | `vX.Y.Z` | `prod` |

To run an environment's latest image anywhere: `docker pull ghcr.io/kumbhakarn/docextract-backend:uat`.

---

## One-time setup

### 1. Get the pipeline files into `main` first

Every branch you create next starts from `main`, so the workflows will be on all of them.

```bash
git clone https://github.com/Kumbhakarn/invoice-processing.git
cd invoice-processing
git switch -c feature/ci-cd
# copy .github/, deploy/ and docs/ from devops-kit into this folder
git add .github deploy docs
git commit -m "Add CI/CD pipeline, Kubernetes manifests and monitoring config"
git push -u origin feature/ci-cd
# open a PR feature/ci-cd -> main on GitHub and merge it
```

### 2. Create the three branches

```bash
git switch main
git pull
git branch dev
git branch uat
git branch prod
git push origin dev uat prod
```

Pushing `dev` and `uat` starts the first **Build & Deploy** runs: CI plus image builds.
The deploy step stays skipped until you turn it on (step 3).

### 3. GitHub settings

**Settings → General**
- Default branch: `dev`, so new PRs target `dev`.
- Pull Requests: allow **Squash merging** (one commit per feature makes cherry-picking easy).

**Settings → Environments.** Create `dev`, `uat`, `prod`:

| Environment | Deployment branches and tags | Protection |
|---|---|---|
| `dev` | branch `dev` | none |
| `uat` | branch `uat` | none (or a reviewer) |
| `prod` | tag `v*` | **Required reviewers: you** |

Give each environment a secret `KUBECONFIG_B64` (see `docs/kubernetes-and-monitoring.md`).

**Settings → Secrets and variables → Actions → Variables**
- `K8S_DEPLOY_ENABLED` = `true` once your cluster is ready.
- `IMAGE_PLATFORMS` = `linux/arm64` only if your server is ARM.

**Settings → Rules → Rulesets**
- Branch ruleset for `prod`: require a pull request and the CI status checks; block force pushes and deletion.
- Branch ruleset for `dev`, `uat`: block force pushes and deletion.
- Tag ruleset for `v*`: restrict creation to yourself.

**Packages.** After the first build, open each package (`docextract-backend`, `docextract-frontend`)
→ Package settings → Change visibility → **Public**. That lets the cluster pull the images without a password.
If you want them private instead, create an image pull secret in each namespace.

---

## Everyday flow

### DEV

```bash
git switch dev
git pull
git switch -c feature/<short-name>
# ...work, commit...
git push -u origin feature/<short-name>
```

Open a PR `feature/<short-name>` → `dev`. When CI is green, **Squash and merge**.
The push to `dev` builds `:dev-<sha>` and deploys it to `docextract-dev`.

### UAT

```bash
git fetch origin --tags
git switch uat
git pull

# Commits in dev that are not in uat yet (already-picked ones are hidden):
git log --oneline --no-merges --cherry-pick --right-only uat...origin/dev

# Pick them oldest first. -x records the original sha in the message.
git cherry-pick -x <sha1> <sha2>
git push origin uat
```

The push to `uat` runs CI, builds `:uat-<sha>` and deploys it to `docextract-uat`.

### PROD

```bash
git fetch origin --tags
git tag --sort=-v:refname | head -5        # see the latest version, pick the next one

git switch -c release/v1.3.0 origin/prod

# Commits in uat that are not in prod yet:
git log --oneline --no-merges --cherry-pick --right-only origin/prod...origin/uat

git cherry-pick -x <sha1> <sha2>
git push -u origin release/v1.3.0
```

Open a PR `release/v1.3.0` → `prod`. When CI is green, merge it. Then tag the result:

```bash
git switch prod
git pull
git tag -a v1.3.0 -m "Release v1.3.0"
git push origin v1.3.0
```

The tag push runs CI and builds `:v1.3.0`. The deploy job then **waits for your approval**
(Actions → the run → Review deployments) and deploys to `docextract-prod`. The pipeline refuses
a `v*` tag that isn't on `prod`. The GitHub Pages demo also updates.

Versioning: `vMAJOR.MINOR.PATCH`. Bump PATCH for fixes, MINOR for features, MAJOR for breaking API changes.

### Hotfix

Fix it in `dev` like any change, then cherry-pick it through `uat`. Then do a `release/vX.Y.(Z+1)`
from `prod` with only that commit. Don't commit directly to `prod`.

### Rollback

- **Fast:** `kubectl -n docextract-prod rollout undo deployment/backend` (and `deployment/frontend`).
- **Clean:** in Actions, open the **Build & Deploy** run for the previous tag and **Re-run all jobs**.

Neither rolls back database migrations. A migration that drops or renames columns needs its own plan.

---

## Things to watch with a cherry-pick flow

- **Missing dependencies.** Picking commit B without commit A, which B builds on, gives conflicts or a broken build in `uat`. CI catches build and test failures, not every behaviour change.
- **Alembic migrations must go in order.** Each file in `backend/migrations/versions/` names its parent (`down_revision`). Cherry-picking a migration without its parent breaks `alembic upgrade`. CI runs `alembic upgrade head` on an empty database to catch this.
- **Never merge between `dev`, `uat` and `prod`.** Cherry-picks create new commits. A merge would bring in duplicates and unreviewed work. Use the `git log --cherry-pick` commands above to see what's pending.
- **UAT tests a rebuilt image, not the DEV one.** Each environment builds from its own commits. That's why UAT is where sign-off happens, not DEV.
- **Merge commits** can't be cherry-picked without `-m 1`. Squash-merging PRs into `dev` avoids this.
