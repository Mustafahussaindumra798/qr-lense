# GitHub Pages Deployment Guide — QR Studio

## Overview

The public website (`docs/`) is built with Vite (`npm run build:website`) into `dist-website/` and deployed automatically via `.github/workflows/pages.yml` on every push to `main`. It can also be served directly from `docs/` if using branch-based GitHub Pages.

## Pages Included

- `index.html` — Home / Product Landing Page
- `privacy.html` — Privacy Policy
- `terms.html` — Terms & Conditions
- `support.html` — Support & FAQ (`hello@cloudexify.site`)
- `about.html` — About Cloudexify (`https://cloudexify.site`)

## Repository Settings Required

1. In GitHub repository **Settings -> Pages**, set **Source** to **GitHub Actions**.
2. Do **not** change a private repository to public solely for Pages if your GitHub plan does not support private Pages; check plan eligibility first.
3. Once enabled, pushing to `main` triggers `.github/workflows/pages.yml` and publishes the verified `dist-website/` artifact.
