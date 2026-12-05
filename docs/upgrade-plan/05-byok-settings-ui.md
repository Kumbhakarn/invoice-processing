# Item 5: Bring-your-own-key settings UI

**Branch:** `feature/byok-settings-ui` · **Area:** frontend · **Depends on:** item 4 (`X-Gemini-*` headers and `GET /api/config`)

## Goal

Users of the public deployment can enter their own Google API key, choose a Gemini model, and copy a ready-made cURL command to test extraction from a terminal.

## Scope

1. **Entry points:** a Settings button in the header (key icon) showing a dot when no key is set, and an "Add API key" call to action on the upload page.
2. **Settings dialog** built on the native `<dialog>` element (`showModal()` gives the top layer, inert background, and `Esc`); restore focus to the opener on close.
3. **API key field:**
   - `type="password"`, `autocomplete="off"`, `spellcheck="false"`, with a reveal toggle (`aria-pressed`);
   - accept only visible ASCII characters (blocks header and command injection); show a soft warning if the key doesn't start with `AIza`;
   - stored in `sessionStorage`; opt-in "Remember on this device" uses `localStorage`; "Forget key" clears both;
   - kept in a separate settings store, because the UI store is reset on every new review.
4. **Setup guide:** three short steps and a link to <https://aistudio.google.com/app/apikey> (`rel="noopener noreferrer"`), stating that the key is sent to this server with each extraction request and is not stored.
5. **Model dropdown:** native `<select>`, filled from `GET /api/config`, with a fallback list if the request fails; defaults to the server's default model.
6. **API client:** add the `X-Gemini-Api-Key` and `X-Gemini-Model` headers **only** on the extract endpoints and only for relative `/api/` URLs, never on `/api/validate` or history, and never in a URL, query key, log, error message, or export.
7. **cURL snippet:**
   - tabs for bash, PowerShell, and cmd, defaulting by platform; target `${location.origin}/api/extract` with `-F "file=@invoice.pdf"`;
   - correct quoting per shell: bash uses `\` continuation and single quotes (escape `'` as `'\''`); PowerShell uses `curl.exe` (in Windows PowerShell 5.1 `curl` is an alias for `Invoke-WebRequest`) and backtick continuation; cmd uses `^` continuation and double quotes;
   - without a key, show the placeholder `YOUR_GEMINI_API_KEY`; with a key, show it masked (`AIza••••1234`) on screen;
   - one-click copy always copies the real command, with a note that it contains the key; fall back to a hidden textarea, then to "Press Ctrl+C"; confirm with "Copied" for two seconds and a `role="status"` live region, without moving focus.
8. **No key set:** "Start review" is disabled with an explanation and an "Add API key" button. On a 401 the upload stays queued so it can be retried, with an "Open settings" link.
9. **Mock mode:** the dialog works and shows a "key is never sent" badge; the mock handler reads the headers; a `docextract:mock-require-key` flag makes the mock return 401 so the flow can be tested.
10. **Security headers:** add a strict Content-Security-Policy in `frontend/nginx.conf`.

## Tests

- Vitest: key storage (session vs. remember vs. forget), cURL builder for each shell (escaping, masking, placeholder), client headers present on extract and absent on `/api/validate`, dialog reveal / copy / fallback / "Copied" / `Esc` returns focus.
- Playwright: after a reload the key is in `sessionStorage`, not `localStorage`; copy works (grant clipboard permissions); the require-key mock flag leads to the call to action.

## Done when

- Implemented, local checks pass, and CI is green on the PR into `dev`.
- This file is deleted and the status table in [README.md](README.md) is updated in the same PR.
