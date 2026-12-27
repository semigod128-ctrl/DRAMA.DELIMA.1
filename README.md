# DRAMA.DELIMA

An editorial guide and watchlist tracker for Pakistani, Turkish, and Middle Eastern television dramas with Urdu and English dubs, mood filtering, broadcast timings, and offline PWA support.

Built with React, Vite, Tailwind CSS v4, and pure JavaScript/JSX — preconfigured with relative asset paths (`./`), hash routing, `.nojekyll`, `404.html`, and an automated GitHub Pages workflow.

## Features

- **Editorial Daily Pick & Guided Collections** — Daily rotating highlight, curated viewing lists, Continue Watching rail, and interactive 2000–2026 era timeline.
- **Searchable 120-Show Archive** — Region, country, genre, era, rating tier, audio/dub, and mood filters (`Melancholic`, `Intense Romance`, `Political Intrigue`, `Family Feud`, and more), plus clickable cast/director/network credits and live TVMaze syncing.
- **Quick-Jump Command Palette (`⌘K` / `Ctrl+K`)** — Instant keyboard navigation across titles, creators, moods, collections, and actions.
- **Side-by-Side Comparison Folio** — Compare up to three dramas on rating, episode count, estimated binge hours, release year, audio options, and tone.
- **Personal Watchlist & Viewing Folio** — Track episode progress, ratings, and notes with completion metrics, regional balance chart, quick-add search, sorting, JSON/CSV backup export/import, and optional Google Sign-In cloud sync.
- **Offline-Ready PWA & Share Cards** — Installable progressive web app with light/dark editorial themes and downloadable PNG share cards.

## Deploy on GitHub Pages

1. Push this repository to GitHub on the `main` (or `master`) branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. The workflow at `.github/workflows/deploy-pages.yml` automatically runs `npm ci`, `npm run lint`, `npm test`, and `npm run build`, then publishes `./dist` to GitHub Pages.
5. Once deployed, enable **Enforce HTTPS** in **Settings → Pages**.

> Works on both project subpaths (`https://<username>.github.io/<repo>/`) and custom domains without modifying `vite.config.js` (`base: './'`).

## Optional: Enable Google Cloud Sync on Your Domain

Out of the box, the watchlist saves automatically in `localStorage` and supports portable JSON/CSV backup files.

To enable Google Sign-In & Cloud Firestore sync on your hosted GitHub Pages URL:
1. Open **Firebase Console → Authentication → Settings → Authorized domains**.
2. Add your GitHub Pages domain (for example, `<username>.github.io` or your custom domain).

## Local Development

Requires **Node.js `>= 20`** (`22.x` recommended).

```bash
npm ci           # Install locked dependencies
npm run dev      # Start local dev server on port 3000
npm test         # Run unit & Firestore rules tests
npm run lint     # Lint JavaScript/JSX and Firestore rules
npm run build    # Build production static bundle to ./dist
npm run preview  # Preview the production ./dist build locally
```

See [DEPENDENCIES.md](./DEPENDENCIES.md) for the complete package and external service reference.
