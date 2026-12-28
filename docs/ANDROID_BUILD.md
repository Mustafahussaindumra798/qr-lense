# Android Build & Signing Guide — QR Studio

## Prerequisites

- Node.js 22+ and npm
- Java Development Kit (JDK) 21
- Android SDK (compileSdk 35, targetSdk 35, minSdk 23)

## Environment Variables for Release Signing

Copy `.env.example` to `.env` (never commit `.env` or `.jks`/`.keystore` files):

- `ANDROID_KEYSTORE_PATH`: Path to your upload keystore file
- `ANDROID_KEYSTORE_PASSWORD`: Keystore password
- `ANDROID_KEY_ALIAS`: Key alias
- `ANDROID_KEY_PASSWORD`: Key password
- `QR_STUDIO_VERSION_CODE`: Integer version code (default `1`)
- `QR_STUDIO_VERSION_NAME`: Semantic version name (default `1.0.0`)

## Build Commands

```bash
# Sync web assets into Android project
npm run cap:sync

# Build release AAB & APK (outputs to release/QRStudio-release.aab)
npm run android:release
```

## Output Artifacts

- **Release AAB:** `release/QRStudio-release.aab`
- **Release APK:** `release/QRStudio-release.apk`
- **Native Debug Symbols ZIP:** `android/app/build/outputs/native-debug-symbols/release/native-debug-symbols.zip` (configured via `ndk { debugSymbolLevel = 'FULL' }` in `android/app/build.gradle`)
