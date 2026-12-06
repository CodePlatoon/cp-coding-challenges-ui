# Documentation Index

Each document covers one portion of the codebase. Read them in order for a full tour, or jump to the area you're working on.

| Doc | Source it describes |
|---|---|
| [architecture.md](architecture.md) | `src/main.jsx`, `src/App.jsx`, overall structure |
| [routing.md](routing.md) | `src/App.jsx`, `src/components/ProtectedRoute.jsx`, `vercel.json` |
| [authentication.md](authentication.md) | `src/context/AuthContext.jsx`, `src/api/axios.js`, password-reset flow and local testing |
| [api.md](api.md) | `src/api/axios.js` and every call site |
| [pages.md](pages.md) | `src/pages/*` (`AuthPage`, `ResetPasswordPage`, …) |
| [components.md](components.md) | `src/components/*` (including `ForgotPasswordModal`) |
| [hooks.md](hooks.md) | `src/hooks/*` |
| [styling.md](styling.md) | `src/styles/global.css`, `src/index.css`, `src/pages/authStyles.js`, inline styles |
| [build-and-deploy.md](build-and-deploy.md) | `package.json`, `vite.config.js`, `eslint.config.js`, `vercel.json` |

Diagrams are written in [Mermaid](https://mermaid.js.org/) and render natively on GitHub.
