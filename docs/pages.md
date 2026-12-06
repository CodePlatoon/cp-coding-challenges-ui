# Pages

Route-level components in `src/pages/`.

## AuthPage

Combined login / sign-up form.

- **State:** `mode` (`'login'` | `'signup'`), `email`, `password`, `confirmPassword`, `error`, `loading`.
- **Validation (client-side):** email must contain `@`; password at least 8 characters; on sign-up the confirmation must match.
- **Submit:** posts to `/api/auth/login/` or `/api/auth/register/`, calls `login(access, refresh)`, navigates to `/welcome`.
- **Redirect:** an effect sends already-authenticated users to `/welcome`.
- **Toggle:** switching mode clears the error and password fields.
- **Forgot my password:** in login mode only, a link button under the sign-up toggle (same `linkButtonStyle`) opens `ForgotPasswordModal`. Focus returns to the button when the modal closes.
- **Reset notice:** when `location.state.passwordReset` is true (set by `ResetPasswordPage`), a green-bordered banner reads "Your password has been changed. Sign in with your new password." The value is derived from `location` during render and cleared with `navigate('/auth', { replace: true, state: null })` on submit, mode switch or opening the modal, so a refresh does not show it again. A signed-in user is logged out by `ResetPasswordPage` first, so the redirect to `/welcome` does not hide the notice.
- **Shared styles:** input, label, card, heading, banner and link-button style objects live in `src/pages/authStyles.js` and are shared with `ResetPasswordPage` and `ForgotPasswordModal`.

```mermaid
stateDiagram-v2
    [*] --> Login
    Login --> Signup: toggleMode
    Signup --> Login: toggleMode
    Login --> Submitting: submit (valid)
    Signup --> Submitting: submit (valid)
    Submitting --> Authenticated: success
    Submitting --> Login: error shown
    Authenticated --> [*]: navigate /welcome
```

## ResetPasswordPage

Public page at `/reset-password`, opened from the emailed link `…/reset-password?uid=<uid>&token=<token>`. Single centered auth-style card (no hero panel). Not redirected when the user is authenticated.

- **State:** `password`, `confirmPassword`, `error`, `loading`, `linkInvalid`.
- **Params:** `uid` and `token` from `useSearchParams`, sent back unchanged.
- **Validation:** password at least 8 characters; confirmation must match (same as sign-up).
- **Submit:** `POST /api/auth/password-reset/confirm/` with `{ uid, token, password }`. On success: `logout()` (clears any existing session), then `navigate('/auth', { replace: true, state: { passwordReset: true } })`.
- **Invalid link state:** shown when `uid` or `token` is missing, or the server returns 400 with a `token` error. Reads "This reset link is invalid or has expired" with a "Back to sign in" button to `/auth`, where "Forgot my password" requests a new link.
- **Errors:** a 400 `password` error (or any other failure) appears in the error banner; the form stays editable.

```mermaid
stateDiagram-v2
    [*] --> Form: uid and token present
    [*] --> Invalid: missing params
    Form --> Submitting: submit (valid)
    Submitting --> Form: password error / network error
    Submitting --> Invalid: 400 token error
    Submitting --> [*]: 200, navigate /auth with passwordReset
    Invalid --> [*]: Back to sign in
```

## WelcomePage

Onboarding screen with a four-card walkthrough (`CARDS`: progress bar, mini-lesson, finding the challenge, writing and running code), each with a screenshot from `public/guide/`.

The start button fetches `/api/challenges/` and routes to the first unpassed challenge, or to `/complete` if everything is already passed. A fetch failure redirects to `/auth`.

## ChallengePage

The core screen. Reads `:id` from the URL and loads all challenges via `useChallenges`.

**Layout:** `ProgressBar` on top, then a two-pane split: `MiniLesson` on the left and `EditorPane` plus the output panel on the right. On narrow viewports (<= 768px) the panes become tabs (`mobileTab`: `lesson` | `editor`).

**State:** `code`, `saveStatus` (`''` | `'saving'` | `'saved'`), `runLoading`, `runResult` (`{ passed, stdout, stderr }`), `mobileTab`.

**Behavior**

1. **Invalid id redirect.** If challenges loaded but none match `:id`, navigate (replace) to the first unpassed challenge, or the first challenge.
2. **Seeding the editor.** When the current challenge changes, `code` is set to `submission || challenge.init_temp || ''` and `runResult` is cleared. A ref (`seededIdRef`) prevents re-seeding the same challenge.
3. **Autosave.** `code` is debounced by 1 second (`useDebounce`); a non-empty debounced value triggers `PATCH /api/challenges/:id/save/`. The status label shows "saving" then "saved" and clears after 2.5s.
4. **Run.** `POST /api/challenges/:id/run/` with the current code. A pass marks the challenge passed locally.
5. **Next.** Moves to the next unpassed challenge, or `/complete` when none remain.

```mermaid
flowchart TD
    Load["Fetch challenges"] --> Found{"id matches a challenge?"}
    Found -->|no| Redirect["Replace with first unpassed"]
    Found -->|yes| Seed["Seed editor: submission or init_temp"]
    Seed --> Edit["User edits code"]
    Edit --> Debounce["Debounce 1s"]
    Debounce --> Save["PATCH save"]
    Edit --> Run["Run Code"]
    Run --> Result{"passed?"}
    Result -->|yes| Mark["Mark passed locally, show Next"]
    Result -->|no| Show["Show stdout / stderr"]
    Mark --> Next{"more unpassed?"}
    Next -->|yes| Load2["Navigate to next challenge"]
    Next -->|no| Done["Navigate to /complete"]
```

## CongratsPage

Final screen. On mount it fetches `/api/challenges/`: if any challenge is unpassed it redirects to the first incomplete one; if the request fails it redirects to `/auth`. Otherwise it shows the completion summary (`OBJECTIVES`) and a submit button that calls `PATCH /api/user/complete/`. Success sets `submitted`; failure shows the server `detail` or a generic message.
