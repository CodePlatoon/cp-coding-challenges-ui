# Components

Reusable pieces in `src/components/`.

```mermaid
flowchart TD
    ChallengePage --> ProgressBar
    ChallengePage --> MiniLesson
    ChallengePage --> EditorPane
    ChallengePage --> Loader
    CongratsPage --> Loader
    App --> ProtectedRoute
```

## ProtectedRoute

Layout route guard. Renders `<Outlet />` if `useAuth().isAuthenticated`, else `<Navigate to="/auth" replace />`. See [routing.md](routing.md).

## ProgressBar

Props: `challenges` (array), `currentId` (string).

Renders one chevron-shaped segment per challenge using `clipPath`. Each segment is numbered and labeled by status:

| Status | Rule | Label | Color |
|---|---|---|---|
| active | `sc.id === currentId` | In Progress | orange |
| completed | `sc.passed` (and not current) | Complete | green |
| future | otherwise | Locked | grey |

The current challenge always shows as active, even if it is already passed.

## MiniLesson

Prop: `content` (string of lesson markdown).

A small purpose-built markdown renderer (no external markdown library). It is parsed line by line and supports:

| Syntax | Output |
|---|---|
| ```` ``` ```` fenced block | Styled `<pre><code>` |
| `# Heading` | `<h2>` |
| `## Heading` | `<h3>` |
| `\| a \| b \|` table rows | Table (first row is the header; separator row skipped) |
| blank line | Spacer |
| anything else | Paragraph |
| `**bold**`, `` `code` `` (inline) | `<strong>`, styled `<code>` |

Unsupported: lists, links, images, italics, nested formatting, and `###` or deeper headings (these render as paragraphs). Output is built from React elements, not `dangerouslySetInnerHTML`, so lesson text is not interpreted as HTML.

```mermaid
flowchart TD
    Line["Next line"] --> Fence{"starts with ```?"}
    Fence -->|yes| Code["Collect until closing fence"]
    Fence -->|no| H1{"# ?"}
    H1 -->|yes| Heading2["h2"]
    H1 -->|no| H2{"## ?"}
    H2 -->|yes| Heading3["h3"]
    H2 -->|no| Tbl{"starts with | ?"}
    Tbl -->|yes| Table["Collect rows, render table"]
    Tbl -->|no| Empty{"blank?"}
    Empty -->|yes| Spacer
    Empty -->|no| Para["Paragraph + inlineFormat"]
```

## ForgotPasswordModal

Props: `open` (boolean), `onClose`. Opened from `AuthPage`'s "Forgot my password" button.

- Returns `null` when closed; the open content is a separate inner component, so each reopen starts with a fresh form (no stale email, error or success state).
- Fixed backdrop plus an auth-style card (`role="dialog"`, `aria-modal="true"`, `aria-labelledby` the heading). Escape and a click on the backdrop (not the card) close it; so do the x button and "Back to sign in". Escape and the Tab trap are document-level keydown listeners (they keep working if focus drops to body); the card has `tabIndex={-1}`. Tab focus is trapped in the card, background scroll is locked while open, and the email input is focused on open. `AuthPage` returns focus to its trigger on close.
- States: form, then loading ("Sending…"), then success. Success shows "If an account exists for that email, a reset link has been sent. Check your inbox." for every 200 and moves focus to the Close button.
- Errors: email without `@` is rejected client-side; a 400 shows `email[0]` inline; anything else shows a generic message.
- Calls `POST /api/auth/password-reset/` through the shared axios instance.

## EditorPane

Props: `value`, `onChange`.

Thin wrapper around Monaco (`@monaco-editor/react`) configured for Python: `vs-dark` theme, 14px font, no minimap, word wrap on, 4-space tabs, `automaticLayout` so it resizes with its container.

## Loader

No props. A centered full-viewport spinner using the theme's stealth and orange colors. It injects its own `@keyframes spin` rule.
