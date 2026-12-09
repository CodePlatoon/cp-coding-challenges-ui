# Authentication

Authentication uses JWT access/refresh tokens issued by the backend. Two pieces cooperate: `AuthContext` (UI state) and the axios instance (token attachment and refresh).

## AuthContext (`src/context/AuthContext.jsx`)

`AuthProvider` initializes `accessToken` from `localStorage['access_token']` and exposes:

| Value | Description |
|---|---|
| `isAuthenticated` | `true` when an access token exists |
| `accessToken` | Current access token (state copy) |
| `login(access, refresh)` | Stores both tokens in `localStorage` and updates state |
| `logout()` | Removes both tokens and clears state |

`useAuth()` throws if used outside `AuthProvider`.

`localStorage` keys: `access_token`, `refresh_token`.

## Sign-in flow

```mermaid
sequenceDiagram
    actor U as User
    participant AP as AuthPage
    participant API as api (axios)
    participant BE as Backend
    participant AC as AuthContext

    U->>AP: Submit email + password
    AP->>AP: validate() (email has @, password >= 8, confirm matches on signup)
    AP->>API: POST /api/auth/login/ or /api/auth/register/
    API->>BE: request
    BE-->>API: { access, refresh }
    API-->>AP: data
    AP->>AC: login(access, refresh)
    AP->>AP: navigate('/welcome', replace)
```

Errors are surfaced from `detail`, `email[0]`, or `password[0]` in the response, with a generic fallback.

## Password reset flow

Two public endpoints under `/api/auth/` (so the 401-refresh interceptor skips them). The emailed link points at the client route `/reset-password?uid=<uid>&token=<token>`.

```mermaid
sequenceDiagram
    actor U as User
    participant AP as AuthPage + ForgotPasswordModal
    participant RP as ResetPasswordPage
    participant BE as Backend
    participant M as Email

    U->>AP: Click "Forgot my password", submit email
    AP->>BE: POST /api/auth/password-reset/ { email }
    BE-->>AP: 200 (same whether or not the account exists)
    AP->>U: "If an account exists... check your inbox"
    BE->>M: Reset link (only if an active user matches)
    U->>RP: Open /reset-password?uid&token
    U->>RP: New password + confirm (min 8, must match)
    RP->>BE: POST /api/auth/password-reset/confirm/ { uid, token, password }
    alt 200
        BE-->>RP: success
        RP->>AP: navigate('/auth', replace, state.passwordReset)
        AP->>U: Green "password changed" notice
    else 400 token error or missing params
        RP->>U: "Link invalid or expired" + Back to sign in
    else 400 password error
        RP->>U: Error banner, form stays open
    end
```

The modal never shows anything account-specific. On success the reset page calls `logout()` so any existing session is cleared before the redirect to `/auth`.

### Testing password reset locally

1. Run the server with the console email backend (the development default). The reset email is printed in the server terminal instead of being sent.
2. On `/auth`, click "Forgot my password", enter a registered email and submit.
3. Copy the link from the server terminal. Gotcha: it prints quoted-printable encoded. `=` appears as `=3D`, and long lines wrap with a trailing `=`. Join the wrapped lines and replace `=3D` with `=` (so `uid=3DMQ` becomes `uid=MQ`). Otherwise the page shows "Link not valid".
4. Open the link, set a new password, and confirm you land on `/auth` with the green notice, then sign in.

Notes:
- Older links stop working once a newer state invalidates them: a successful login after the request, or a completed reset, invalidates earlier links (the token is tied to the user's password hash and last login).
- The server's `ALLOWED_HOSTS` must include `localhost` (bare host names, no scheme or port) and `CORS_ALLOWED_ORIGINS` must include the client origin (default `http://localhost:5173`), or the requests fail.
- The link's origin comes from the server's `FRONTEND_URL`; it must match where the client is running (in production, `https://<vercel-prod-domain>`; see [build-and-deploy.md](build-and-deploy.md)).

### Effect on other sessions

A successful reset makes the server blacklist all of the user's refresh tokens. The client does nothing special for other browsers or devices:

- Their access token keeps working until it expires (at most 60 minutes).
- Their next call to `/api/auth/refresh/` returns 401, so the axios interceptor clears both tokens and sends the browser to `/auth`.
- In the browser that completes the reset, `ResetPasswordPage` calls `logout()` first, so its own old tokens are cleared immediately.

`POST /api/auth/register/` ignores the `Authorization` header, so a stale Bearer token left in storage no longer makes sign-up fail with a 401.

## Token handling in axios (`src/api/axios.js`)

- **Request interceptor:** reads `access_token` from `localStorage` on every request and sets `Authorization: Bearer <token>`.
- **Response interceptor:** on a `401`, attempts a single refresh and replays the failed request.
  - Requests to URLs containing `/api/auth/` are never retried (avoids loops on bad login credentials).
  - Each request is retried at most once (`_retry` flag).
  - While a refresh is in flight, other 401'd requests are queued in `failedQueue` and replayed with the new token once it arrives.
  - If there is no refresh token, or refreshing fails, both tokens are removed and the browser is sent to `/auth` via `window.location.href`. Exception: if the refresh call returns 429 (throttled), the tokens are kept, there is no redirect, and the queued requests are rejected with the 429 error so the page can show the throttle message.

```mermaid
sequenceDiagram
    participant C as Caller
    participant I as Interceptor
    participant BE as Backend

    C->>BE: Request with access token
    BE-->>I: 401
    alt auth endpoint or already retried
        I-->>C: Reject
    else refresh already running
        I->>I: Queue request
        Note over I: Replayed after refresh resolves
    else first 401
        I->>BE: POST /api/auth/refresh/ { refresh }
        alt refresh succeeds
            BE-->>I: { access }
            I->>I: Save token, flush queue
            I->>BE: Replay original request
            BE-->>C: Response
        else refresh fails / no refresh token
            I->>I: Clear tokens
            I-->>C: Redirect to /auth, reject
        end
    end
```

## Caveats

- After a password reset, other signed-in sessions are not signed out instantly: they stay usable until their access token expires (up to 60 minutes), then fail on refresh and are redirected to `/auth`.
- The refresh and forced-redirect paths update `localStorage` directly and use `window.location.href`, so `AuthContext` state is reset by the full page load rather than by calling `logout()`.
- Tokens in `localStorage` are readable by any script on the page; keep third-party scripts minimal.
- `logout()` is called only by `ResetPasswordPage` (after a successful reset); there is no sign-out button.
