# Item 6: Backend hardening

**Branch:** `feature/backend-hardening` · **Area:** backend · **Public API change:** none expected

## Goal

Keep one request from exhausting the server's CPU or memory, and stop rebuilding expensive objects on every request, before the app is exposed publicly.

## Scope

1. **Bounded PNG validation:** the upload check inflates PNG image data to verify its structure. Stop once the output exceeds the size the header says the image should have (`height × (1 + width × bytes per pixel)`), and run the CPU-bound file checks in a worker thread (`asyncio.to_thread`) so they never block the event loop.
2. **Check dimensions before decoding:** in `services/evidence/pages.py`, read and check `image.size` before copying, rotating, or converting pixels, and set `Image.MAX_IMAGE_PIXELS` from `MAX_IMAGE_WIDTH × MAX_IMAGE_HEIGHT`. Avoid holding every frame of a multi-frame image in memory at once.
3. **Reuse the OCR engine:** create one OCR processor in the application lifespan, keep it on `app.state`, and reuse it across requests instead of building a new engine, thread pool, and model session per request.
4. **Field matching off the event loop:** run the evidence matcher through a worker thread.
5. **Optional, if it stays small:** switch to the SDKs' async clients (`AsyncOpenAI`, google-genai `client.aio`) so slow provider calls don't occupy the default thread pool that page decoding also uses.

## Tests

- A PNG whose data inflates far beyond its declared size is rejected quickly and without large memory use.
- Oversized images are rejected before any pixel decoding (assert the decode path isn't reached).
- The OCR processor is created once per app and shared across requests.
- Existing extraction and evidence tests pass unchanged.

## Done when

- Implemented, `uv run ruff check .`, `uv run mypy src`, `uv run pytest` (including the slow OCR test), and the Docker image build pass, and CI is green on the PR into `dev`.
- This file is deleted and the status table in [README.md](README.md) is updated in the same PR.
