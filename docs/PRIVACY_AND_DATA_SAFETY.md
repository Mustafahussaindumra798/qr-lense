# Privacy & Google Play Data Safety Audit — QR Studio

## Code & Dependency Audit Findings

- **Runtime Dependencies:** `@capacitor/app`, `@capacitor/core`, `@capacitor/filesystem`, `@capacitor/haptics`, `@capacitor/share`, `@capacitor/splash-screen`, `@capacitor/status-bar`, `jsqr`, `qrcode`.
- **Network Requests:** Zero runtime network requests. No Google Fonts CDN, no Tailwind CDN, no analytics, no crash reporting, no ads.
- **Android Permissions:**
  - `android.permission.CAMERA` (optional hardware feature `android.hardware.camera`, requested at runtime only when user starts live scanning).
  - `android.permission.INTERNET` is explicitly removed from `AndroidManifest.xml`.
- **Data Storage:** History, favorites, and settings are stored strictly in on-device `localStorage` with `android:allowBackup="false"`.

## Google Play Data Safety Answers

- **Does your app collect or share any of the required user data types?** **No**
- **Is all user data encrypted in transit?** Not applicable (no data is transmitted off-device).
- **Do you provide a way for users to request that their data be deleted?** Yes (in-app Delete per item, Clear All History in Settings, or uninstalling the app).
