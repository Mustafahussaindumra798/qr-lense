# QR Studio — by Cloudexify

> **Code Your Future** • Offline-first QR Code Generator, Customizer & Scanner for Android and Web.

- **Application Name:** QR Studio
- **Application ID:** `site.cloudexify.qrstudio`
- **Version:** `1.0.0` (versionCode `1`)
- **Developer:** Cloudexify
- **Website:** https://cloudexify.site
- **Support Email:** hello@cloudexify.site

## Features

- **9 QR Data Types:** Website URL, Wi-Fi (WPA/WEP/Open), Contact (vCard 3.0), Plain Text, Phone, SMS, Email, Geographic Location, and Social Profile.
- **Studio Customization:** Solid or gradient foreground colors, transparent background support, Square / Rounded / Circular Dot modules, Square / Rounded corner eyes, WCAG contrast validation, and centered logo embedding (auto-upgrading Error Correction to High `H`).
- **High-Resolution Export:** Export crisp PNGs (`512px`, `1024px`, `2048px`, `4096px`) or infinite-resolution SVG vectors, save to device (`Documents/QRStudio/` on Android), or share via native Android share sheet.
- **Offline QR Scanner:** Live camera scanning (camera permission requested only when activated) with flashlight toggle, plus gallery/image QR decoding via `jsQR`.
- **Local History & Favorites:** Save, search, filter, favorite, re-edit, share, and delete designs locally on-device.
- **Privacy-First:** No internet permission in Android, no ads, no accounts, no analytics, and no cloud uploads.

## Quick Start

```bash
npm install
npm run dev          # Local development server
npm run typecheck    # Strict TypeScript check
npm test             # Vitest unit tests
npm run build        # Production web bundle -> dist/
npm run build:website # Public support website -> dist-website/
```

## Android Build & Release

```bash
npm run cap:sync         # Build web + sync Capacitor Android project
npm run android:release  # Build signed AAB -> release/QRStudio-release.aab
```

See [docs/ANDROID_BUILD.md](docs/ANDROID_BUILD.md) and [docs/PLAY_STORE_RELEASE_PLAN.md](docs/PLAY_STORE_RELEASE_PLAN.md) for signing, native debug symbols, and Play Store release instructions.
