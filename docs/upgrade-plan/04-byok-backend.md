# Item 4: Bring-your-own-key backend

**Branch:** `feature/byok-backend` · **Area:** backend · **Changes the public API:** yes. Update `docs/api-contract.md` in this PR.

## Goal

Each extraction request can carry the user's own Gemini API key and chosen model. The key is used for that request only and is never logged, stored, or echoed back. Public deployments can require a user key so the server's own provider keys are never spent.

## Scope

1. **Groundwork, no behaviour change:**
   - move the duplicated upload reading and size/type checks in `api/routes/extract.py` and `api/routes/evidence.py` into one shared helper;
   - move the duplicated provider and persistence error mapping into shared helpers (the evidence route is also missing the database-error handling that the extract route has).
2. **Request headers:** `X-Gemini-Api-Key` and `X-Gemini-Model`, read by one FastAPI dependency used by both POST routes.
   - Wrap the key in `SecretStr`; accept 1–256 visible ASCII characters; never put it on `request.state`, in context variables, logs, errors, or the database.
   - Never accept the key in a query string.
   - A model header without a key is rejected.
3. **Credentials:** a frozen `ProviderCredentials` value (provider, model, key, `key_source`: `server` or `user`) resolved before any decoding or OCR, and passed through the extractor and evidence pipeline instead of reading settings inside the adapters.
   - Build the Gemini client per request with an explicit key, `vertexai=False`, the existing timeout, and a single attempt. **Never pass `api_key=None`:** the SDK would silently fall back to the server's environment variables.
4. **Provider order:**
   - user key sent: Gemini only, with the user's model, one attempt, no fallback;
   - no key and `REQUIRE_USER_API_KEY=false`: today's behaviour (OpenAI, then Gemini, with server keys);
   - no key and `REQUIRE_USER_API_KEY=true`: reject before any decoding; server keys are never read.
5. **Settings:** `REQUIRE_USER_API_KEY` (default `false`; `true` in prod) and `GEMINI_ALLOWED_MODELS` (default: the configured `GEMINI_MODEL`; a validator requires the default to be in the list). Add both to `backend/.env.example`.
6. **`GET /api/config`:** returns whether a user key is required, whether a server key is available, the allowed Gemini models, and the default model.
7. **Fix Gemini error classification:** the current code reads a `status_code` attribute that the google-genai SDK doesn't provide, so a bad key or a rate limit is reported as a generic provider failure. Classify with the SDK's `APIError` (`code` / `status`).
8. **Error responses** (final codes are fixed in the contract update):

   | Situation | Status | Code |
   |---|---|---|
   | Key required but not sent | 401 | `PROVIDER_KEY_REQUIRED` |
   | Google rejected the user's key | 401 | `INVALID_PROVIDER_KEY` |
   | Model not in the allowlist | 422 | `MODEL_NOT_ALLOWED` |
   | Model header sent without a key | 422 | `INVALID_REQUEST` |
   | Server's own key rejected | 502 | `PROVIDER_AUTHENTICATION_FAILURE` (unchanged) |

9. **Records:** stored provider attempts gain `key_source`; skip the cost estimate for user keys; never store the key or a hash of it.
10. **Explicit retries:** set the OpenAI and Gemini SDK retry counts explicitly and log the real value instead of a hard-coded `0`.
11. **Docs:** `docs/api-contract.md` (new endpoint, request-header table, provider order, error codes, environment variables, the never-logged/never-stored note), regenerate `frontend/openapi.json` (`npm run gen:api`), and update the "OpenAI first" wording in `README.md` and `AGENTS.md`.

## Tests

- Settings: defaults, list parsing, allowlist validator.
- Extractor: with a user key only Gemini is called and a failure doesn't fall back; the client receives the key, `vertexai=False`, timeout, and retry setting; fake SDK errors (400 / 403 / 429) are classified correctly; resolution never yields a `None` key; required mode ignores server keys.
- Routes: missing key in required mode returns 401 and nothing is decoded; disallowed model returns 422; rejected key returns 401; a key marker never appears in log output, responses, or persisted attempts; server mode behaves as before.
- `GET /api/config` in both modes.
- Provider calls stay mocked; no test needs live credentials.

## Done when

- Implemented, `uv run ruff check .`, `uv run mypy src`, and `uv run pytest` pass, and CI is green on the PR into `dev`.
- The contract changes are summarised in the PR description.
- This file is deleted and the status table in [README.md](README.md) is updated in the same PR.
