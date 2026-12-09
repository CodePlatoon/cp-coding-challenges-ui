# Build, Tooling, and Deployment

## Scripts

| Script | Command | Notes |
|---|---|---|
| `dev` | `vite` | Dev server with HMR |
| `build` | `vite build` | Outputs to `dist/` |
| `preview` | `vite preview` | Serves the built output |
| `lint` | `eslint .` | `dist/` is ignored |

## Dependencies

**Runtime:** `react`, `react-dom`, `react-router-dom`, `axios`, `@monaco-editor/react`.

**Dev:** `vite`, `@vitejs/plugin-react`, `eslint`, `@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`, `@types/react`, `@types/react-dom`.

`package.json` also has `overrides` for `dompurify` and `minimatch`. These force patched versions of transitive dependencies (from `monaco-editor` and `eslint`) to clear security advisories. They can be removed once upstream releases pick up the fixes. Run `npm audit` to check.

## Vite config (`vite.config.js`)

- Uses `@vitejs/plugin-react`.
- Dev server proxies `/api` to `http://localhost:8000` with `changeOrigin: true`.

## ESLint config (`eslint.config.js`)

Flat config applied to `**/*.{js,jsx}`, extending ESLint recommended, react-hooks recommended, and the react-refresh Vite preset. `no-unused-vars` is an error, except for names starting with an uppercase letter or underscore.

## Environment

| Variable | Used in | Default |
|---|---|---|
| `VITE_API_BASE_URL` | `src/api/axios.js` | `http://localhost:8000` |

Vite inlines `VITE_*` variables into the client bundle at build time, so they are public. Never put secrets in them.

## Deployment flow

```mermaid
flowchart LR
    Push["git push"] --> Vercel["Vercel build: npm run build"]
    Vercel --> Dist["dist/ static assets"]
    Dist --> CDN["Served from CDN"]
    CDN --> Rewrite{"Path has file extension?"}
    Rewrite -->|yes| File["Serve file"]
    Rewrite -->|no| Index["Rewrite to /index.html"]
    Index --> Router["React Router resolves route"]
```

## Production checklist

- **Branch:** Vercel deploys from `main`.
- **Deep links:** `vercel.json` rewrites every path without a file extension to `/index.html`, so links like `/reset-password?uid=...&token=...` load directly (verified in production).
- **API URL:** set `VITE_API_BASE_URL=https://<api-domain>` in the Vercel project settings. Vite inlines it at build time, so changing it requires a redeploy. The default is duplicated in the refresh call in `src/api/axios.js`; change both if you touch the default.
- **Server side:** the API runs behind nginx + Certbot (HTTPS). There is no Vite proxy in production, so the server's `CORS_ALLOWED_ORIGINS` must include `https://<vercel-prod-domain>`. The server's `FRONTEND_URL` must equal that same origin, because password-reset email links are built from it (a wrong value makes the links point at localhost).
- **Smoke test:** "Forgot my password" on `/auth` shows the generic "If an account exists..." message; the emailed link opens `/reset-password` on the Vercel domain; a successful reset lands on `/auth` with the success notice and the new password works.
