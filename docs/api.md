# Backend API Usage

All requests go through the shared axios instance in `src/api/axios.js`.

- **Base URL:** `import.meta.env.VITE_API_BASE_URL`, defaulting to `http://localhost:8000`.
- **Dev proxy:** `vite.config.js` also proxies `/api` to `http://localhost:8000`.
- **Auth header:** added automatically; see [authentication.md](authentication.md).

## Endpoints

| Method | Path | Called from | Request body | Response (fields used) |
|---|---|---|---|---|
| POST | `/api/auth/register/` | `AuthPage` | `{ email, password }` | `{ access, refresh }` |
| POST | `/api/auth/login/` | `AuthPage` | `{ email, password }` | `{ access, refresh }` |
| POST | `/api/auth/refresh/` | axios interceptor | `{ refresh }` | `{ access }` |
| POST | `/api/auth/password-reset/` | `ForgotPasswordModal` | `{ email }` | `200 { detail }` (identical whether or not the account exists); `400 { email: [...] }` only for a malformed email |
| POST | `/api/auth/password-reset/confirm/` | `ResetPasswordPage` | `{ uid, token, password }` | `200 { detail }`; `400 { token: [...] }` (invalid/expired link) or `{ password: [...] }` |
| GET | `/api/challenges/` | `useChallenges`, `WelcomePage`, `CongratsPage` | — | Array of `{ id, passed, submission, challenge: { init_temp, ... } }` |
| PATCH | `/api/challenges/:id/save/` | `ChallengePage` | `{ submission }` | — (status only) |
| POST | `/api/challenges/:id/run/` | `ChallengePage` | `{ submission }` | `{ passed, stdout, stderr }` |
| PATCH | `/api/user/complete/` | `CongratsPage` (call currently commented out) | — | — (status only) |

After a successful password reset the server blacklists the user's refresh tokens. Other sessions keep working until their access token expires (up to 60 minutes); their next `/api/auth/refresh/` returns 401 and the interceptor clears the tokens and redirects to `/auth` (see [authentication.md](authentication.md)). `/api/auth/register/` ignores the `Authorization` header.

The refresh call uses bare `axios` (not the configured instance) so it bypasses the interceptors.

## Who calls what

```mermaid
flowchart LR
    AuthPage -->|"POST login / register"| BE[(Backend)]
    Interceptor["axios interceptor"] -->|"POST refresh"| BE
    useChallenges -->|"GET challenges"| BE
    WelcomePage -->|"GET challenges"| BE
    CongratsPage -->|"GET challenges"| BE
    CongratsPage -.->|"PATCH user/complete (commented out)"| BE
    ChallengePage -->|"PATCH save (manual)"| BE
    ChallengePage -->|"POST run"| BE
```

## Run-code request lifecycle

```mermaid
sequenceDiagram
    actor U as User
    participant CP as ChallengePage
    participant BE as Backend

    U->>CP: Click Run Code (disabled while code equals the last run code)
    CP->>BE: POST /api/challenges/:id/run/ { submission }
    alt success
        BE-->>CP: { passed, stdout, stderr }
        CP->>CP: Show result panel
        opt passed
            CP->>CP: updateChallenge(id, { passed: true })
        end
    else error
        BE-->>CP: error (detail)
        CP->>CP: Show stderr = detail or generic message
    else 429
        BE-->>CP: 429 + Retry-After
        CP->>CP: Show amber "Run limit reached" notice (not a failed result)
    end
```

## Error handling conventions

- Use `getErrorMessage(err, fallback)` from `src/api/errors.js` (it returns the throttle message for a 429, otherwise `detail`, then the first field error of `email`, `password`, `uid`, `submission`, then `fallback`). `isThrottled(err)` is true for a 429. `AuthPage`, `ForgotPasswordModal`, `ResetPasswordPage` and `ChallengePage` all use it.
- Run errors (non-429) map the message into the `stderr` slot of the result panel; a 429 shows a separate amber notice instead.
- `useChallenges` stores `err.message` in its `error` state.
- A failed challenge fetch on `WelcomePage` / `CongratsPage` redirects to `/auth`.

## Throttling (429)

- Throttled endpoints: `POST /api/auth/login/`, `/api/auth/refresh/`, `/api/auth/register/`, `/api/auth/password-reset/`, `/api/auth/password-reset/confirm/` and `POST /api/challenges/:id/run/` (10/min per user). `save/` and `GET /api/challenges/` are never throttled.
- The body is `{ "detail": "Request was throttled. Expected available in N seconds." }` and the `Retry-After` header holds the integer seconds (CORS-exposed; read `err.response.headers['retry-after']`). `getErrorMessage` never shows the raw DRF text (`errors.js` also exports `getRetryAfterSeconds` and `waitMessage` for the run countdown). It reads the header, falls back to the number in `detail`, then to "Please wait a moment". Under 60 seconds it says seconds; above, it rounds up to minutes ("Too many attempts. Please wait about 2 minutes and try again.").
- There is no automatic retry on 429; the user retries.
- **Refresh returning 429:** the refresh token is still valid, so the interceptor rejects the queued requests with that error and does not clear tokens or redirect to `/auth`. The page then shows the throttle message. Any other refresh failure still clears tokens and redirects.
- The password-reset 429 is identical for known and unknown emails, so showing it leaks nothing. `ForgotPasswordModal` shows it as an inline error and never the "check your inbox" success state.
- `/run/` may return a server-cached result for identical code; the response shape is unchanged.
