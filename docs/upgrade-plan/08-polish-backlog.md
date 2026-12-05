# Polish backlog

Findings from the audits and from item 2 that are not scheduled yet. Move an entry into a numbered item (or a new file) when it's picked up. Delete this file when it's empty.

## Before public launch

- Request rate limiting per client IP in `frontend/nginx.conf` (`limit_req`) and a global `asyncio.Semaphore` around the extraction pipeline.
- Upload retention: add a `PERSIST_UPLOADS` flag or a retention policy, so a public site doesn't keep every document indefinitely.

## Frontend

- **Field-list space at 1280×720:** make the "Needs review" box collapsible and keep Export on the toolbar row (may move into item 3).
- **Dark mode:**
  - validation issue buttons are nearly unreadable (light background, white text) (may move into item 3);
  - the upload heading is invisible (`text-ink`);
  - `text-black/40–60` has no dark variants;
  - `text-forest` on the dark background is about 2.6:1 contrast.
- **Locator:** the "up" edge pill sits behind the header.
- **Shortcuts:** the `?` shortcut still uses the older input-only focus guard; add "Enter to edit" after J/K selection.
- **Performance:** the fields panel subscribes to the whole UI store (use selectors with `useShallow`); hover re-renders the whole PDF page tree and is never cleared on mouse leave.
- **Viewer:** Ctrl + wheel also zooms the browser (needs a non-passive native listener); no fit-to-width, so pages scroll horizontally on narrow screens.
- **Unsaved edits:** the logo and History links skip the unsaved-edits guard; there is no `beforeunload` guard.
- **Upload page:** the dropzone isn't keyboard reachable; failed or cancelled items can't be retried or removed; the progress bar is fixed at 38% with no `role="progressbar"`.
- **Dialogs:** no focus trap, initial focus, or focus restore; the metrics drawer and history confirm don't close on `Esc`. A shared dialog component would cover all three.
- **Accessibility (from the `web-design-guidelines` review):** no main landmark or skip link on the workspace; mobile tabs lack `tabpanel` and arrow keys; decorative icons aren't `aria-hidden`; inputs lack `name` / `autocomplete`; `scrollIntoView` calls ignore reduced motion; the metrics drawer lacks `overscroll-contain`; the preview `<img>` has no width and height; filter chips lack `aria-pressed`; small `text-slate-400` labels are about 2.5:1 contrast.
- **Smaller items:** the export menu never closes; CSV export should neutralise values starting with `= + - @`; validation shows raw field paths and clicking an issue for a filtered-out field does nothing; the "not saved" notice appears three times; the "Totals" section is really a catch-all, and "Other fields" is dead code.

## Backend

- Run OCR and the LLM call concurrently (`asyncio.gather`); report a missing-provider error before OCR runs.
- Evidence persistence drops attempt outcome, duration, and fallback details that the extract path keeps.
- Map `DocumentDecodeError` by subclass instead of by message text.
- Consolidate the four near-identical provider adapters in `services/extractor.py`.
- Contract drift: `PROVIDER_TIMEOUT` is returned if any provider times out (the contract says all); the quota/billing category is never mapped; `NOT_FOUND`, `METHOD_NOT_ALLOWED`, and `HTTP_ERROR` aren't in the contract table.
- The database is pinged twice per request (`pool_pre_ping` plus `SELECT 1`), and there is no connect timeout.
- Default model names differ between `core/config.py` and `backend/.env.example`.
