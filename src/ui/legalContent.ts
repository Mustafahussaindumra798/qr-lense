export type LegalTab = 'privacy' | 'terms' | 'support' | 'about';

export const BRAND_INFO = {
  appName: 'QR Studio',
  developer: 'Cloudexify',
  tagline: 'Code Your Future',
  email: 'hello@cloudexify.site',
  website: 'https://cloudexify.site',
  version: '1.0.0',
};

export function getLegalHtml(tab: LegalTab): string {
  switch (tab) {
    case 'privacy':
      return `
        <div class="space-y-4 text-sm leading-relaxed text-[var(--on-surface-variant)]">
          <p class="text-xs uppercase tracking-wider font-semibold text-[var(--primary)]">Last Updated: December 28, 2026</p>
          <p><strong>${BRAND_INFO.appName}</strong> is developed by <strong>${BRAND_INFO.developer}</strong> (${BRAND_INFO.tagline}). We built QR Studio with a strict local-first, privacy-first architecture.</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">1. Information We Process</h3>
          <p>All QR code generation, styling, logo embedding, and QR code decoding happen <strong>100% locally on your device</strong>. QR Studio does not collect, transmit, sell, or upload your QR content, logos, or scan history to any Cloudexify server or third party.</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">2. Local Storage</h3>
          <p>Your saved QR designs, favorites, scan history, and app preferences are stored exclusively in your device's local storage. You can delete individual items or clear all history at any time from History or Settings.</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">3. Camera & File Permissions</h3>
          <ul class="list-disc pl-5 space-y-1">
            <li><strong>Camera:</strong> Requested only when you tap to start live QR scanning. Video frames are processed in memory on-device and never recorded or transmitted.</li>
            <li><strong>Files / Photos:</strong> Accessed only when you choose an image to scan, upload a custom center logo, or save/share an exported PNG/SVG file.</li>
          </ul>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">4. No Ads, No Tracking, No Accounts</h3>
          <p>QR Studio contains no advertisements, no analytics SDKs, no crash-reporting telemetry, and requires no account registration.</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">5. Children's Privacy</h3>
          <p>Because QR Studio operates offline and collects no personal data, we do not knowingly collect any information from children under 13 (or applicable local age).</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">6. Contact</h3>
          <p>Questions? Email <a href="mailto:${BRAND_INFO.email}" class="text-[var(--primary)] underline">${BRAND_INFO.email}</a> or visit <a href="${BRAND_INFO.website}" target="_blank" rel="noopener noreferrer" class="text-[var(--primary)] underline">${BRAND_INFO.website}</a>.</p>
        </div>
      `;
    case 'terms':
      return `
        <div class="space-y-4 text-sm leading-relaxed text-[var(--on-surface-variant)]">
          <p class="text-xs uppercase tracking-wider font-semibold text-[var(--primary)]">Effective: December 28, 2026</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)]">1. Acceptance of Terms</h3>
          <p>By using ${BRAND_INFO.appName} by ${BRAND_INFO.developer}, you agree to these Terms and Conditions.</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">2. User-Generated Content & Exports</h3>
          <p>You retain full ownership and responsibility for all QR codes, URLs, Wi-Fi credentials, vCards, logos, and exported PNG/SVG files you create or scan using QR Studio.</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">3. Acceptable Use</h3>
          <p>You agree not to use QR Studio to encode malicious links, phishing payloads, or unlawful content. Always verify scanned URLs before opening them.</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">4. Intellectual Property</h3>
          <p>The QR Studio name, logo, UI design, and Cloudexify brand marks belong to ${BRAND_INFO.developer}.</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">5. Limitation of Liability</h3>
          <p>QR Studio is provided "as is" without warranties of any kind. Always test-scan customized QR codes before commercial printing.</p>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">6. Contact</h3>
          <p>Reach us at <a href="mailto:${BRAND_INFO.email}" class="text-[var(--primary)] underline">${BRAND_INFO.email}</a>.</p>
        </div>
      `;
    case 'support':
      return `
        <div class="space-y-4 text-sm leading-relaxed text-[var(--on-surface-variant)]">
          <h3 class="text-base font-semibold text-[var(--on-surface)]">Frequently Asked Questions</h3>
          <div class="p-3.5 rounded-2xl bg-[var(--surface-low)] space-y-1">
            <p class="font-semibold text-[var(--on-surface)]">Does QR Studio work offline?</p>
            <p>Yes! All QR generation, customization, PNG/SVG export, and scanning run 100% offline on your device.</p>
          </div>
          <div class="p-3.5 rounded-2xl bg-[var(--surface-low)] space-y-1">
            <p class="font-semibold text-[var(--on-surface)]">Why does adding a logo change Error Correction to High (H)?</p>
            <p>A center logo covers part of the QR matrix. Level H provides 30% error recovery so cameras still scan your code reliably.</p>
          </div>
          <div class="p-3.5 rounded-2xl bg-[var(--surface-low)] space-y-1">
            <p class="font-semibold text-[var(--on-surface)]">My custom QR won't scan easily. What should I check?</p>
            <p>Check the live contrast indicator in the Generator—aim for at least 4.5:1 contrast between foreground and background, and keep quiet-zone margins enabled.</p>
          </div>
          <h3 class="text-base font-semibold text-[var(--on-surface)] pt-2">Contact Support</h3>
          <p>Email <a href="mailto:${BRAND_INFO.email}" class="text-[var(--primary)] underline font-medium">${BRAND_INFO.email}</a> with your device model, Android version, and steps to reproduce any issue.</p>
        </div>
      `;
    case 'about':
      return `
        <div class="space-y-4 text-sm leading-relaxed text-[var(--on-surface-variant)]">
          <div class="flex items-center gap-4 p-4 rounded-2xl bg-[var(--surface-low)]">
            <img src="./logo.svg" alt="QR Studio Logo" class="w-14 h-14 rounded-2xl shadow-md" />
            <div>
              <h3 class="text-lg font-bold text-[var(--on-surface)]">${BRAND_INFO.appName}</h3>
              <p class="text-xs text-[var(--primary)] font-semibold">Version ${BRAND_INFO.version} • by ${BRAND_INFO.developer}</p>
              <p class="text-xs text-[var(--on-surface-variant)]">${BRAND_INFO.tagline}</p>
            </div>
          </div>
          <p><strong>${BRAND_INFO.appName}</strong> is a fast, offline-first QR code studio engineered by <strong>${BRAND_INFO.developer}</strong>. Create crisp, customizable QR codes with gradients, rounded modules, embedded logos, and high-resolution PNG (up to 4096px) or vector SVG exports—without ads, accounts, or tracking.</p>
          <div class="space-y-2 pt-2">
            <p><strong>Website:</strong> <a href="${BRAND_INFO.website}" target="_blank" rel="noopener noreferrer" class="text-[var(--primary)] underline">${BRAND_INFO.website}</a></p>
            <p><strong>Support:</strong> <a href="mailto:${BRAND_INFO.email}" class="text-[var(--primary)] underline">${BRAND_INFO.email}</a></p>
          </div>
        </div>
      `;
  }
}
