# Hooks

Custom hooks in `src/hooks/`, plus the `useAuth` hook from `AuthContext`.

## useChallenges

```js
const { challenges, loading, error, updateChallenge } = useChallenges();
```

Fetches `GET /api/challenges/` once on mount.

| Return | Description |
|---|---|
| `challenges` | Array of user-challenge records (initially `[]`) |
| `loading` | `true` until the request settles |
| `error` | `null`, or `err.message` / `'Failed to load challenges'` |
| `updateChallenge(id, updates)` | Shallow-merges `updates` into the matching record in local state; does not call the API |

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Loaded: 200 OK
    Loading --> Failed: error
    Loaded --> Loaded: updateChallenge(id, updates)
```

Each `ChallengePage` mount creates its own copy of this state. Navigating between `/challenges/:id` params does not remount the page, so it does not refetch; `ChallengePage` instead keeps the cache current with `updateChallenge(id, { submission })` after each save or run response, and `{ passed: true }` after a pass. Only a fresh mount (for example from `/welcome`) refetches. A 429 is stored as the friendly `getErrorMessage` text.

## useAuth

Defined in `src/context/AuthContext.jsx`. Returns `{ isAuthenticated, login, logout, accessToken }` and throws outside `AuthProvider`. See [authentication.md](authentication.md).
