# Dependencies — DRAMA.DELIMA

This document lists all runtime, build, development, and external web dependencies for **DRAMA.DELIMA**, a pure JavaScript/JSX static editorial catalog built with Vite and React and ready for GitHub Pages hosting.

## Runtime & Toolchain Requirements

| Requirement | Version | Notes |
| --- | --- | --- |
| **Node.js** | `>= 20.0.0` (recommended `22.x`) | Matches `.github/workflows/deploy-pages.yml`; native `node --test` runs the unit test suite with no TypeScript compiler required. |
| **Package Manager** | `npm >= 10` (or `bun`) | `package-lock.json` is included for deterministic `npm ci` installs in CI and GitHub Actions; `bun.lock` is also present. |
| **Language** | Pure JavaScript (ES2022) & JSX | Zero TypeScript runtime or build dependencies (`jsconfig.json` provides editor hints). |

## Application & Build Dependencies (`dependencies`)

| Package | Version Range | Purpose in DRAMA.DELIMA |
| --- | --- | --- |
| `react` | `^19.0.1` | Core UI library for all views, dialogs, filters, and state hooks (`src/App.jsx`, `src/components/*.jsx`). |
| `react-dom` | `^19.0.1` | Client-side DOM renderer mounted in `src/main.jsx`. |
| `firebase` | `^13.5.1` | Google Sign-In (`firebase/auth`) and cloud-synced personal watchlist persistence (`firebase/firestore`) configured via `src/lib/firebase.js`. |
| `lucide-react` | `^0.546.0` | UI icon set used across navigation, cards, search, filters, watchlist controls, and maintenance tools. |
| `recharts` | `^3.11.3` | Interactive rating distribution histogram chart (`src/components/RatingDistributionChart.jsx`). |
| `vite` | `^8.3.0` | Static site bundler (`vite.config.js`) with relative `./` base path, `.nojekyll`, and `404.html` generation for GitHub Pages. |
| `@vitejs/plugin-react` | `^6.1.1` | JSX transform and React integration for Vite. |
| `@tailwindcss/vite` | `^4.3.3` | Tailwind CSS v4 Vite integration powering utility styling and dark/light theme classes. |
| `@google/genai` | `^2.4.0` | Template SDK package retained in workspace (not bundled into the static client). |
| `dotenv` | `^17.2.3` | Environment variable loader for optional local tooling (`.env.example`). |
| `express` | `^4.21.2` | Optional local server dependency from base template (not required for static GitHub Pages builds). |
| `motion` | `^12.23.24` | Animation library retained in workspace dependencies. |

## Development & Linting Dependencies (`devDependencies`)

| Package | Version Range | Purpose |
| --- | --- | --- |
| `eslint` | `^10.17.0` | Pure JavaScript & JSX linter configured in `eslint.config.mjs` (`npm run lint`). |
| `@firebase/eslint-plugin-security-rules` | `^0.0.2` | Static security linter for `firestore.rules`. |
| `tailwindcss` | `^4.3.3` | Tailwind CSS v4 core stylesheet engine (`@import "tailwindcss";` in `src/index.css`). |
| `autoprefixer` | `^10.4.21` | CSS vendor-prefix utility retained in dev dependencies. |
| `vite-plugin-pwa` | `^2.0.0` | Offline service worker, Workbox asset precaching, and Web App Manifest generator for Vite (`vite.config.js`). |

## External Services & Web Resources

| Service / Resource | Endpoint / Origin | Usage |
| --- | --- | --- |
| **Firebase Auth & Cloud Firestore** | Configured in `firebase-applet-config.json` | Optional Google Sign-In and cross-device watchlist sync (falls back gracefully to `localStorage` when signed out or offline). |
| **TVMaze Public REST API** | `https://api.tvmaze.com` | Live regional drama search and archive batch syncing (`src/utils/webArchive.js`); curated 120-show catalog works fully offline without it. |
| **Google Fonts** | `https://fonts.googleapis.com` | Editorial typography: *Playfair Display*, *Plus Jakarta Sans*, and *IBM Plex Mono* (`index.html`). |

## Installation & Verification Commands

```bash
# Clean, deterministic install (used by GitHub Pages CI)
npm ci

# Start local development server (port 3000)
npm run dev

# Run pure Node.js unit & Firestore rules tests
npm test

# Run ESLint across JavaScript/JSX and Firestore security rules
npm run lint

# Build static production bundle for GitHub Pages (outputs to ./dist)
npm run build
```

## HTTPS & Hosting Security

- **Automatic HTTPS Redirect (Public Hosts)**: On non-loopback origins (`http://` outside `localhost`/`127.0.0.1`), `index.html` upgrades visitors to `https://` before application hydration.
- **Mixed-Content Protection**: Allowlisted external artwork (`static.tvmaze.com`, `lh3.googleusercontent.com`), TVMaze REST endpoints (`https://api.tvmaze.com`), Google Fonts, and generated share URLs automatically enforce `https://`.
- **GitHub Pages TLS**: Enable **Enforce HTTPS** under **Repository Settings → Pages** after deploying via `.github/workflows/deploy-pages.yml`.

