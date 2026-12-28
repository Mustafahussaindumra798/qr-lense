# Android Release QA Checklist — QR Studio

## Core QR Generation & Customization

- [ ] Generate URL, Wi-Fi, Contact, Text, Phone, SMS, Email, Location, and Social QR codes.
- [ ] Verify invalid inputs display clear validation messages and disable export.
- [ ] Test solid color, linear gradient, transparent background, square/rounded/dots modules, and corner eye styles.
- [ ] Upload a center logo and confirm Error Correction automatically upgrades to `H`.
- [ ] Verify low-contrast color pairs trigger the contrast warning.
- [ ] Test-scan exported QR codes with a second phone camera to confirm readability.

## Export & Native Android Integration

- [ ] Export PNG at 512px, 1024px, 2048px, and 4096px.
- [ ] Export SVG vector and verify valid XML output.
- [ ] Save file to `Documents/QRStudio/` on Android 13+ and Android 10–12.
- [ ] Share PNG and SVG via native Android Share sheet.
- [ ] Verify hardware Back button closes modals, navigates back to Home from sub-tabs, and exits cleanly from Home.
- [ ] Verify Light/Dark mode updates Android Status Bar colors.
- [ ] Verify keyboard (`adjustResize`) does not obscure input fields.

## Scanner & Privacy

- [ ] Confirm camera permission is NOT requested on app launch.
- [ ] Tap "Start Camera Scanner" and verify runtime camera permission prompt appears.
- [ ] Scan a QR code via live camera and via "Scan from Image / Gallery".
- [ ] Verify `INTERNET` permission is absent in final merged `AndroidManifest.xml`.
