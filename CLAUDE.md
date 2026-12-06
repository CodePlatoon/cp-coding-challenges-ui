# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

This is the `client/` half of a two-project wrapper. The parent `../CLAUDE.md` covers how client and server connect (auth, CORS, `SelectedChallenge` IDs, tests never sent to client); don't duplicate it here. Per-area docs live in `docs/` (start with `docs/README.md`).

## Commands

```bash
npm install
npm run dev        # Vite on :5173
npm run lint       # ESLint flat config (eslint.config.js)
npm run build
```

There is no test runner. Plain JavaScript (JSX), no TypeScript.

## Architecture

- `src/main.jsx` wraps `App` in `AuthProvider`. `src/App.jsx` defines all routes with the data router (`createBrowserRouter` + `RouterProvider`): `/auth` is public. `/welcome`, `/challenges/:id` and `/complete` sit behind `ProtectedRoute`. Unknown paths redirect to `/`.
- `AuthContext` only mirrors the `localStorage` tokens into React state (`isAuthenticated`, `login`, `logout`). `src/api/axios.js` reads the tokens straight from `localStorage`, not from context. When the refresh fails, it clears storage and does `window.location.href = '/auth'`. That is a full page reload, so context state is not updated.
- `useChallenges` is not shared state. Each page that calls it (and `WelcomePage` and `CongratsPage`, which call `GET /api/challenges/` directly) fetches its own copy. After a passing run, `ChallengePage` patches its local copy with `updateChallenge(id, { passed: true })`. Other pages see the change only because they refetch on mount.
- `ChallengePage` flow: seeds the editor from `current.submission || current.challenge.init_temp` once per challenge (tracked by `seededIdRef`), saves manually via a Save button or Cmd/Ctrl+S (`PATCH .../save/`, no autosave), and runs via `POST .../run/` (Run is disabled until the code changes after a run; a run response also counts as saved because the server saves first). `useBlocker` (so `App.jsx` uses `createBrowserRouter` + `RouterProvider`) opens a leave modal on any in-app navigation away with unsaved changes; `beforeunload` covers tab close. If `:id` matches no assignment, it redirects to the first unpassed challenge.
- `CongratsPage` has the final-submit call (`PATCH /api/user/complete/`) commented out. Check it before assuming submission is wired up.
- `MiniLesson` is a hand-written markdown renderer for `challenge.mini_lesson` content. It is not a markdown library, so new syntax needs support added there.

## Styling

Inline style objects that reference CSS tokens (`var(--color-blue)`, `var(--font-heading)`, …) defined in `src/styles/global.css`. Global CSS is used only for resets, button classes (`btn-primary`, `btn-secondary`), and the 768px responsive rules. `src/App.css` is an unused Vite-template leftover.

## Env

`VITE_API_BASE_URL` sets the API base URL (default `http://localhost:8000`). The refresh call in `axios.js` duplicates this default, so change both if you touch it. Don't read `.env` files.
