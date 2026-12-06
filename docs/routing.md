# Routing

Routing is defined entirely in `src/App.jsx` using `react-router-dom` v7's data router: `createBrowserRouter` builds the route objects at module level and `App` renders `<RouterProvider>`. The data router is required for `useBlocker` (unsaved-changes guard in `ChallengePage`). `AuthProvider` still wraps `App` in `main.jsx`, so `RootRedirect` and `ProtectedRoute` can call `useAuth`.

## Route table

| Path | Element | Guarded | Notes |
|---|---|---|---|
| `/` | `RootRedirect` | No | Sends authenticated users to `/welcome`, others to `/auth` |
| `/auth` | `AuthPage` | No | Login / register; redirects to `/welcome` if already signed in. Shows a success notice when navigated to with `state.passwordReset` |
| `/reset-password` | `ResetPasswordPage` | No | Reads `uid` and `token` from the query string; usable whether or not signed in (no redirect) |
| `/welcome` | `WelcomePage` | Yes | Walkthrough cards and "start" button |
| `/challenges/:id` | `ChallengePage` | Yes | Lesson + editor for one challenge |
| `/complete` | `CongratsPage` | Yes | Final submission screen |
| `*` | `Navigate to="/"` | No | Unknown URLs fall back to `/` |

## Route guarding

`ProtectedRoute` is a layout route: it renders `<Outlet />` when `useAuth().isAuthenticated` is true, otherwise redirects to `/auth`.

```mermaid
flowchart TD
    Req["Navigate to protected path"] --> PR{"isAuthenticated?"}
    PR -->|yes| Page["Render page via Outlet"]
    PR -->|no| Auth["Redirect to /auth"]
```

Guarding is client-side only and based on the presence of an access token. A stale or expired token is handled by the axios refresh interceptor ([authentication.md](authentication.md)); the backend enforces real authorization.

## Redirect map

```mermaid
flowchart LR
    root["/"] -->|authenticated| welcome["/welcome"]
    root -->|anonymous| auth["/auth"]
    unknown["any other path"] --> root
    auth -->|"login success / already authed"| welcome
    reset["/reset-password"] -->|"reset success (state.passwordReset)"| auth
    reset -->|"invalid link: Back to sign in"| auth
    welcome -->|"Start: first unpassed"| ch["/challenges/:id"]
    welcome -->|"all passed"| complete["/complete"]
    ch -->|"unknown id"| ch2["/challenges/first-unpassed"]
    ch -->|"Next, none left"| complete
    complete -->|"not all passed"| ch3["/challenges/first-incomplete"]
```

Most programmatic redirects use `replace: true` so the back button doesn't return to a transitional page.

## SPA hosting

Deep links such as `/challenges/abc` must resolve to `index.html` on the host. `vercel.json` rewrites any path without a file extension to `/index.html`:

```json
{ "rewrites": [{ "source": "/((?!.*\\.).*)", "destination": "/index.html" }] }
```
