# Pages

Route-level components in `src/pages/`.

## AuthPage

Combined login / sign-up form.

- **State:** `mode` (`'login'` | `'signup'`), `email`, `password`, `confirmPassword`, `error`, `loading`.
- **Validation (client-side):** email must contain `@`; password at least 8 characters; on sign-up the confirmation must match.
- **Submit:** posts to `/api/auth/login/` or `/api/auth/register/`, calls `login(access, refresh)`, navigates to `/welcome`. Errors go through `getErrorMessage`, so a 429 reads "Too many attempts. Please wait about N minutes and try again."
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
- **Errors:** a 400 `password` error (or any other failure) appears in the error banner; the form stays editable. A 429 shows the throttle message from `getErrorMessage`.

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

The start button fetches `/api/challenges/` and routes to the first unpassed challenge, or to `/complete` if everything is already passed. A fetch failure redirects to `/auth`, except a 429, which shows the throttle message under the button.

## ChallengePage

The core screen. Reads `:id` from the URL and loads all challenges via `useChallenges`.

**Layout:** `ProgressBar` on top, then a two-pane split: `MiniLesson` on the left and `EditorPane` plus the output panel on the right. On narrow viewports (<= 768px) the panes become tabs (`mobileTab`: `lesson` | `editor`).

**State:** `code`, `savedCode` (last code the server confirmed), `saving`, `saveError`, `runLoading`, `runResult` (`{ passed, stdout, stderr }`), `runNotice` (429 message), `lastRunCode` (last code that got a run response), `mobileTab`.

**Behavior**

1. **Invalid id redirect.** If challenges loaded but none match `:id`, navigate (replace) to the first unpassed challenge, or the first challenge.
2. **Seeding the editor.** When the current challenge changes, `code` and `savedCode` are set to `submission || challenge.init_temp || ''`, and `runResult`, `runNotice`, `saveError` and `lastRunCode` are cleared. A ref (`seededIdRef`) prevents re-seeding the same challenge.
3. **Manual save (no autosave).** The Save button, or Cmd/Ctrl+S while the editor has focus (a Monaco command registered in `onMount`, which also blocks the browser's save dialog), sends `PATCH /api/challenges/:id/save/`. The command calls `saveRef.current`, refreshed every render, so it never uses stale code. The toolbar status shows "Unsaved changes" (`code !== savedCode`), "Saving", "Saved" or "Save failed" (red; the reason is in the tooltip). Save is disabled with nothing to save or while saving. A `beforeunload` warning is active while there are unsaved changes, and `useBlocker` guards in-app navigation. The blocker condition is `dirty && currentLocation.pathname !== nextLocation.pathname`, so Back/Forward, Next, links and another `/challenges/:id` open `UnsavedChangesModal` (Save & leave / Leave without saving / Stay), while same-path changes are not blocked. `handleNext` just navigates; the blocker intercepts it. Save & leave calls `saveRef.current()` (latest code) and proceeds only if it succeeds and `blockerRef.current.state` is still `'blocked'`, so pressing Stay/Esc during the save cancels the navigation.
4. **Run.** `POST /api/challenges/:id/run/` with the current code. A response (pass or fail) sets `lastRunCode` and `savedCode` to the submitted code (the server saves before running, so a run also saves) and patches the cached `submission`; a pass patches `passed: true` even if the user already navigated away. Run is disabled while `code === lastRunCode`, with the hint "Edit your code to run it again" (the toolbar hint is hidden at <= 768px; there a slim `#run-hint-mobile` bar under the tabs shows it only on the Editor tab, and the button's `aria-describedby` points at it only while it is rendered, else is unset; the button's title always explains it; the toolbar status label becomes visually hidden, not removed, so screen readers still read it). A pass marks the challenge passed locally. A 429 shows an amber "Run limit reached" notice instead of the red result panel; its wait time is a live countdown built from the `Retry-After` expiry (ticks every second, the notice clears itself at 0, and the interval is cleaned up on unmount, challenge switch or a new run; with no `Retry-After` it shows the generic wait text and no timer) and leaves Run retryable; 5xx and network errors show as before and are also retryable.
   Save and run successes also patch the local cache with `updateChallenge(id, { submission })`, so reseeding after Back shows the newest code. A 429 that came from the token refresh is labelled "Too many requests" instead of "Run limit reached".
5. **Next.** Moves to the next unpassed challenge, or `/complete` when none remain.

```mermaid
flowchart TD
    Load["Fetch challenges"] --> Found{"id matches a challenge?"}
    Found -->|no| Redirect["Replace with first unpassed"]
    Found -->|yes| Seed["Seed editor: submission or init_temp"]
    Seed --> Edit["User edits code"]
    Edit --> Save["Save button / Cmd+S: PATCH save"]
    Edit --> Run["Run Code"]
    Run --> Result{"passed?"}
    Result -->|yes| Mark["Mark passed locally, show Next"]
    Result -->|no| Show["Show stdout / stderr"]
    Mark --> Next{"more unpassed?"}
    Next -->|yes| Load2["Navigate to next challenge"]
    Next -->|no| Done["Navigate to /complete"]
```

## CongratsPage

Final screen. On mount it fetches `/api/challenges/`: if any challenge is unpassed it redirects to the first incomplete one; if the request fails it redirects to `/auth` (a 429 instead shows the throttle message with a "Try again" button). Otherwise it shows the completion summary (`OBJECTIVES`) and a submit button. The `PATCH /api/user/complete/` call is currently commented out in `handleSubmit`, so the button does not send anything to the server yet; the `submitted` and error handling around it is in place.
