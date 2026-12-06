# Styling

Styling is a mix of global CSS (tokens, resets, responsive rules) and inline style objects in components.

## File layout

```mermaid
flowchart LR
    main["main.jsx"] --> index["index.css"]
    index -->|"@import"| global["styles/global.css"]
```

`src/App.css` is a leftover from the Vite template and is not imported anywhere.

## Design tokens (`styles/global.css`)

CSS custom properties on `:root`:

| Token | Value | Typical use |
|---|---|---|
| `--color-orange` | `#FF600D` | Active state, accents, spinner |
| `--color-gray` | `#333333` | Body text |
| `--color-green` | `#507737` | Completed state, success |
| `--color-blue` | `#003049` | Headings, header bars |
| `--color-stealth` | `#DAD9D9` | Borders, locked state |
| `--color-teal` | `#3B7F82` | Links and link buttons, card subheadings, code-block accents |
| `--font-body` | Open Sans | Body copy |
| `--font-heading` | Tahoma | Headings, labels |
| `--font-accent` | Caveat | Decorative text |

Open Sans and Caveat are loaded from Google Fonts in `index.html`. The page background is `#ECEAE3`.

## Conventions

- Components reference tokens through `var(--...)` inside inline style objects.
- Global CSS is used where inline styles can't reach: resets, `.mobile-tab` states, and media queries.
- Some component-specific colors (for example the dark output panel and lesson code blocks) are hard-coded hex values rather than tokens.

## Shared auth styles (`src/pages/authStyles.js`)

Style objects shared by `AuthPage`, `ResetPasswordPage` and `ForgotPasswordModal`, so the three screens stay visually identical:

| Export | Used for |
|---|---|
| `inputStyle`, `labelStyle` | Text inputs and uppercase field labels |
| `cardStyle` | White auth card with the 4px `--color-green` left border |
| `headingStyle`, `subheadingStyle` | Centered `--font-heading` title and `--color-teal` subtitle |
| `linkButtonStyle` | Underlined teal text button (sign-up toggle, "Forgot my password", "Back to sign in") |
| `errorBannerStyle` | Red banner with a `#dc2626` left border |
| `successBannerStyle` | Green banner: `--color-green` left border and text on a light green (`#f1f7ec`) background, used for the "password changed" notice |

It is a plain `.js` file, not a component file, because the `react-refresh/only-export-components` lint rule requires component files to export only components. It exports objects only. The modal is a fixed full-viewport backdrop (`rgba(0,48,73,0.55)`, `z-index: 1000`) with the card centered and 1rem side padding, which holds at the 768px breakpoint.

## Responsive behavior

Below `768px`:

- The challenge page's lesson/editor split collapses into a tabbed view. `.mobile-tabs` is shown, and `.mobile-hidden` hides the inactive pane. `.mobile-hidden` only has an effect at this breakpoint, so both panes display side by side on desktop.
- The auth page hides the `.auth-hero` panel and shows `.auth-mobile-brand` branding. `ResetPasswordPage` has no hero panel and always shows its own wordmark.

```mermaid
flowchart LR
    Wide["> 768px"] --> Split["Lesson | Editor side by side"]
    Narrow["<= 768px"] --> Tabs["Tab bar: Lesson / Editor"]
    Tabs --> One["Only the active pane visible"]
```
