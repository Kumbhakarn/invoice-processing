# Upgrade plan

Working plan for the audit, UI upgrade, and bring-your-own-key (BYOK) work. Each remaining item has its own file. **When an item is finished, the PR that completes it deletes its file and updates the status table below.** When every item is done, delete this folder.

## How we work

- One item = one branch = one pull request into `dev`.
- The maintainer creates branches and runs every git command that changes the repository (add, commit, push, merge). Claude and its sub-agents only edit files and run read-only git commands.
- Each item is implemented by a fresh, scoped sub-agent that reads `AGENTS.md`, the relevant sub-folder `AGENTS.md`, `docs/api-contract.md` when the API is involved, and only the files the item needs.
- Before the PR is opened: lint, typecheck, unit tests, build, and end-to-end tests run locally, and the results are reported as they actually ran.
- **Approval gate:** after each PR is merged, work stops until the maintainer explicitly approves the next item.
- No new UI dependencies. Use the existing Tailwind setup and `lucide-react` icons.
- Frontend items apply the installed design skills `frontend-design` (quality floor, restraint, copy) and `web-design-guidelines` (review every changed file).
- Promotion beyond `dev` follows [`docs/release-process.md`](../release-process.md).

## Decisions already made

| Topic | Decision |
|---|---|
| Key storage | The user's Google API key is kept in `sessionStorage` by default. An opt-in "Remember on this device" switch uses `localStorage`. A "Forget key" button clears both. |
| Provider routing | When a user sends their own key, extraction uses Gemini only. There is no fallback to the server's OpenAI or Gemini keys. |
| Key transport | Request headers `X-Gemini-Api-Key` and `X-Gemini-Model`. The key is never logged, stored, or put in a URL. |
| Models | The server keeps an allowlist of Gemini models; the UI reads it from `GET /api/config`. |
| UI libraries | None added. |

## Status

| # | Item | Branch | Status |
|---|---|---|---|
| 0 | Backend Docker image builds | `fix/backend-dockerfile-home` | Done (PR #23) |
| 1 | Confirm defaults | (decision) | Done |
| 2 | Workspace layout and scrolling | `feature/workspace-layout` | Done (PR #24) |
| 3 | [Line items redesign](03-line-items.md) | `feature/line-items` | Next |
| 4 | [BYOK backend](04-byok-backend.md) | `feature/byok-backend` | Planned |
| 5 | [BYOK settings UI](05-byok-settings-ui.md) | `feature/byok-settings-ui` | Planned |
| 6 | [Backend hardening](06-backend-hardening.md) | `feature/backend-hardening` | Planned |
| 7 | [Release to uat and prod](07-release-promotion.md) | release flow | Planned |
| – | [Polish backlog](08-polish-backlog.md) | to be scheduled | Unscheduled |
