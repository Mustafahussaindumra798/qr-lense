# Architecture — QR Studio

## Overview

QR Studio is a modular, offline-first TypeScript + Vite + Capacitor 7 Android application built around the Material Design 3 + Glassmorphism UI design system (`UI_qr_lens_studio/`).

## Directory Structure

- `src/types/qr.ts`: Strict TypeScript interfaces for categories, styles, export options, history items, and app settings.
- `src/core/qrPayload.ts`: Input validation, Wi-Fi/vCard/mailto/geo/tel/SMS payload encoding, and scanned payload parsing.
- `src/core/contrast.ts`: WCAG relative luminance and contrast ratio validation for foreground/background and gradients.
- `src/core/qrRenderer.ts`: QR matrix generation (`qrcode`), SVG renderer (solid/gradient, square/rounded/dots, transparent bg, centered logo with automatic `H` error correction), and high-resolution Canvas/PNG exporter up to `4096×4096`.
- `src/core/qrScanner.ts`: Offline QR decoding (`jsQR`) for live camera video frames and uploaded/gallery image files.
- `src/core/storage.ts`: Local-first persistence (`localStorage`) for saved/scanned history, favorites, onboarding state, and settings.
- `src/core/platform.ts`: Capacitor 7 bridge for Android back button, status bar, splash screen, haptics, file saving (`@capacitor/filesystem`), and native sharing (`@capacitor/share`).
- `src/ui/`: Offline inline SVG icons (`icons.ts`) and shared legal/support content (`legalContent.ts`).
- `android/`: Capacitor Android project (`site.cloudexify.qrstudio`).
- `website/`: Static multi-page support/legal site built with `vite.website.config.ts` into `dist-website/`.
- `assets/logo/` & `store/assets/`: Scalable SVG brand assets and rendered PNG icons/feature graphic.
