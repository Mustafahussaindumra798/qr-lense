# Google Play Store Release Plan — QR Studio

1. **Pre-Release Verification**
   - Run `npm run typecheck`, `npm test`, `npm run build`, and `npm run build:website`.
   - Confirm `package.json` version (`1.0.0`) matches `QR_STUDIO_VERSION_NAME` (`1.0.0`) and `QR_STUDIO_VERSION_CODE` (`1` for initial release, increment monotonically for every upload).

2. **Generate Signed Release Bundle**
   - Set signing environment variables (`ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`).
   - Run `npm run android:release` to produce `release/QRStudio-release.aab` and `android/app/build/outputs/native-debug-symbols/release/native-debug-symbols.zip`.

3. **Play Console Setup**
   - Create app `QR Studio` (`site.cloudexify.qrstudio`).
   - Upload `store/assets/icon-512.png` (512×512) and `store/assets/feature-graphic-1024x500.png` (1024×500).
   - Copy descriptions and contact details from `store/listing.md`.
   - Complete Data Safety form using `docs/PRIVACY_AND_DATA_SAFETY.md` ("Does your app collect or share any of the required user data types? -> No").

4. **Internal Testing -> Production**
   - Upload `release/QRStudio-release.aab` and native debug symbols ZIP to Internal Testing track.
   - Complete `docs/ANDROID_RELEASE_QA.md` on a physical Android device.
   - Promote to Production once QA passes.
