import './styles/main.css';
import {
  DEFAULT_FORM_DATA,
  DEFAULT_QR_STYLE,
  type AppSettings,
  type ErrorCorrectionLevel,
  type ExportFormat,
  type ExportResolution,
  type EyeStyle,
  type HistoryItem,
  type ModuleStyle,
  type QrCategory,
  type QrFormData,
  type QrStyleConfig,
} from './types/qr';
import { buildQrPayload, parseScannedPayload, sanitizeFilename, type ParsedScanResult } from './core/qrPayload';
import { validateQrContrast } from './core/contrast';
import { exportQrPngBlob, getEffectiveErrorCorrection, renderQrSvg } from './core/qrRenderer';
import { scanImageFile, scanVideoFrame } from './core/qrScanner';
import {
  addHistoryItem,
  clearAllHistory,
  deleteHistoryItem,
  isOnboarded,
  loadHistory,
  loadSettings,
  markOnboarded,
  saveSettings,
  toggleFavoriteItem,
} from './core/storage';
import {
  initNativePlatform,
  saveExportFile,
  shareExportFile,
  shareTextPayload,
  triggerHaptic,
  updateNativeStatusBar,
} from './core/platform';
import { icon, type IconName } from './ui/icons';
import { BRAND_INFO, getLegalHtml, type LegalTab } from './ui/legalContent';

type Route = 'home' | 'generate' | 'scanner' | 'history' | 'settings';
type HistoryFilter = 'all' | 'generated' | 'scanned' | 'favorites';

interface AppState {
  route: Route;
  showOnboarding: boolean;
  form: QrFormData;
  style: QrStyleConfig;
  editingId: string | null;
  history: HistoryItem[];
  historyFilter: HistoryFilter;
  searchQuery: string;
  settings: AppSettings;
  exportModalOpen: boolean;
  exportFormat: ExportFormat;
  exportSize: ExportResolution;
  exportFilename: string;
  exportBusy: boolean;
  scanResult: ParsedScanResult | null;
  cameraActive: boolean;
  cameraError: string | null;
  torchEnabled: boolean;
  legalModalTab: LegalTab | null;
  toast: string | null;
}

const initialSettings = loadSettings();

const state: AppState = {
  route: 'home',
  showOnboarding: !isOnboarded(),
  form: structuredClone(DEFAULT_FORM_DATA),
  style: {
    ...DEFAULT_QR_STYLE,
    errorCorrection: initialSettings.defaultErrorCorrection,
  },
  editingId: null,
  history: loadHistory(),
  historyFilter: 'all',
  searchQuery: '',
  settings: initialSettings,
  exportModalOpen: false,
  exportFormat: initialSettings.defaultExportFormat,
  exportSize: initialSettings.defaultExportSize,
  exportFilename: 'qr-studio-code',
  exportBusy: false,
  scanResult: null,
  cameraActive: false,
  cameraError: null,
  torchEnabled: false,
  legalModalTab: null,
  toast: null,
};

let mediaStream: MediaStream | null = null;
let scanRafId: number | null = null;
let toastTimer: number | null = null;
let lastScannedRaw = '';
let lastScannedAt = 0;

function showToast(msg: string): void {
  state.toast = msg;
  renderToast();
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    state.toast = null;
    renderToast();
  }, 2800);
}

function renderToast(): void {
  const existing = document.getElementById('toast-container');
  if (!existing) return;
  if (!state.toast) {
    existing.innerHTML = '';
    return;
  }
  existing.innerHTML = `
    <div class="px-4 py-3 rounded-2xl bg-[#0b1c30] text-white text-sm font-medium shadow-xl flex items-center gap-2 border border-white/10">
      <span class="text-[#60a5fa]">${icon('check', 'w-4 h-4')}</span>
      <span>${escapeHtml(state.toast)}</span>
    </div>
  `;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applyTheme(): void {
  const root = document.documentElement;
  if (state.settings.theme === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
  }
  void updateNativeStatusBar(state.settings.theme === 'dark');
}

function stopCamera(): void {
  if (scanRafId !== null) {
    cancelAnimationFrame(scanRafId);
    scanRafId = null;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
  state.cameraActive = false;
  state.torchEnabled = false;
}

async function startCamera(): Promise<void> {
  state.cameraError = null;
  if (!navigator.mediaDevices?.getUserMedia) {
    state.cameraError = 'Live camera is unavailable in this environment. Use "Scan from Image" below.';
    render();
    return;
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    state.cameraActive = true;
    render();

    const video = document.getElementById('scanner-video') as HTMLVideoElement | null;
    const canvas = document.getElementById('scanner-canvas') as HTMLCanvasElement | null;
    if (!video || !canvas) return;

    video.srcObject = mediaStream;
    await video.play();

    const tick = () => {
      if (!state.cameraActive || state.route !== 'scanner') return;
      const decoded = scanVideoFrame(video, canvas);
      if (decoded) {
        const now = Date.now();
        if (decoded !== lastScannedRaw || now - lastScannedAt > 3000) {
          lastScannedRaw = decoded;
          lastScannedAt = now;
          handleDecodedQr(decoded);
          return;
        }
      }
      scanRafId = requestAnimationFrame(tick);
    };
    scanRafId = requestAnimationFrame(tick);
  } catch (err) {
    stopCamera();
    state.cameraError =
      err instanceof Error && err.name === 'NotAllowedError'
        ? 'Camera permission was denied. You can grant permission or scan a QR image from your gallery.'
        : 'Unable to access camera. Try scanning from an image instead.';
    render();
  }
}

async function toggleTorch(): Promise<void> {
  if (!mediaStream) return;
  const track = mediaStream.getVideoTracks()[0];
  if (!track) return;
  const caps = track.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
  if (!caps?.torch) {
    showToast('Flashlight not supported on this camera');
    return;
  }
  const next = !state.torchEnabled;
  try {
    await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
    state.torchEnabled = next;
    render();
  } catch {
    showToast('Unable to toggle flashlight');
  }
}

function handleDecodedQr(raw: string): void {
  stopCamera();
  void triggerHaptic(state.settings.hapticsEnabled);
  const parsed = parseScannedPayload(raw);
  state.scanResult = parsed;

  const item: HistoryItem = {
    id: `scan-${Date.now()}`,
    title: parsed.title,
    subtitle: parsed.subtitle,
    category: parsed.category,
    payload: parsed.raw,
    style: { ...DEFAULT_QR_STYLE },
    source: 'scanned',
    isFavorite: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  state.history = addHistoryItem(item);
  render();
}

function navigate(route: Route): void {
  if (state.route === 'scanner' && route !== 'scanner') {
    stopCamera();
  }
  state.route = route;
  void triggerHaptic(state.settings.hapticsEnabled);
  render();
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 18) return 'Good Afternoon';
  return 'Good Evening';
}

function getCategoryMeta(cat: QrCategory): { label: string; icon: IconName } {
  const map: Record<QrCategory, { label: string; icon: IconName }> = {
    url: { label: 'Website', icon: 'language' },
    wifi: { label: 'Wi-Fi', icon: 'wifi' },
    contact: { label: 'Contact', icon: 'contact' },
    text: { label: 'Text', icon: 'text' },
    phone: { label: 'Phone', icon: 'phone' },
    sms: { label: 'SMS', icon: 'sms' },
    email: { label: 'Email', icon: 'mail' },
    location: { label: 'Location', icon: 'location' },
    social: { label: 'Social', icon: 'share' },
  };
  return map[cat];
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

function renderOnboarding(): string {
  return `
    <div class="fixed inset-0 z-50 bg-[var(--bg)] flex flex-col justify-between p-6 max-w-md mx-auto">
      <div class="pt-8 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <img src="./logo.svg" alt="QR Studio" class="w-10 h-10 rounded-xl shadow-md" />
          <div>
            <span class="font-bold text-lg text-[var(--on-surface)] block leading-tight">${BRAND_INFO.appName}</span>
            <span class="text-xs text-[var(--primary)] font-medium">by ${BRAND_INFO.developer}</span>
          </div>
        </div>
        <button id="skip-onboarding" class="text-sm font-medium text-[var(--on-surface-variant)] px-3 py-1.5 rounded-full hover:bg-[var(--surface-low)]">Skip</button>
      </div>

      <div class="space-y-6 my-auto">
        <div class="w-24 h-24 rounded-3xl qr-gradient-bg flex items-center justify-center shadow-2xl mx-auto">
          <img src="./logo.svg" alt="QR Studio Emblem" class="w-20 h-20 rounded-2xl" />
        </div>
        <div class="text-center space-y-2">
          <h1 class="text-3xl font-bold tracking-tight text-[var(--on-surface)]">Precision QR Studio</h1>
          <p class="text-sm text-[var(--on-surface-variant)] leading-relaxed">
            Create custom QR codes with gradients, logos, and 4096px PNG/SVG exports—plus instant offline scanning.
          </p>
        </div>
        <div class="grid gap-3 text-left">
          <div class="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/30 flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-[var(--surface-low)] text-[var(--primary)] flex items-center justify-center">${icon('palette')}</div>
            <div>
              <p class="font-semibold text-sm">Full Customization</p>
              <p class="text-xs text-[var(--on-surface-variant)]">Gradients, rounded dots, contrast check & center logos</p>
            </div>
          </div>
          <div class="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/30 flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-[var(--surface-low)] text-[var(--primary)] flex items-center justify-center">${icon('shield')}</div>
            <div>
              <p class="font-semibold text-sm">100% Offline &amp; Private</p>
              <p class="text-xs text-[var(--on-surface-variant)]">No accounts, no ads, no cloud uploads—everything stays on device</p>
            </div>
          </div>
        </div>
      </div>

      <button id="start-app-btn" class="w-full h-14 rounded-2xl qr-gradient-bg text-white font-semibold text-base shadow-xl active:scale-95 transition-transform">
        Get Started
      </button>
    </div>
  `;
}

function renderHome(): string {
  const quickCats: QrCategory[] = ['url', 'wifi', 'contact', 'text', 'email', 'phone'];
  const recent = state.history
    .filter((item) => {
      if (!state.searchQuery.trim()) return true;
      const q = state.searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.payload.toLowerCase().includes(q)
      );
    })
    .slice(0, 6);

  return `
    <header class="fixed top-0 left-0 right-0 z-30 glass-bar border-b border-[var(--outline-variant)]/20 pt-safe">
      <div class="flex items-center justify-between px-4 h-16 max-w-4xl mx-auto gap-3">
        <div class="flex items-center gap-2.5 shrink-0">
          <img src="./logo.svg" alt="QR Studio" class="w-8 h-8 rounded-lg shadow-sm" />
          <span class="font-bold text-base tracking-tight text-[var(--on-surface)] hidden sm:inline">QR Studio</span>
        </div>
        <div class="flex-1 max-w-md relative">
          <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--on-surface-variant)] pointer-events-none">${icon('search', 'w-4 h-4')}</span>
          <input id="home-search" type="text" value="${escapeHtml(state.searchQuery)}" placeholder="Search scans or codes..." class="w-full h-10 pl-10 pr-4 rounded-full bg-[var(--surface-low)] text-sm text-[var(--on-surface)] placeholder:text-[var(--outline)] border border-[var(--outline-variant)]/30 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30" />
        </div>
        <button id="home-about-btn" aria-label="About QR Studio" class="w-10 h-10 rounded-full flex items-center justify-center text-[var(--primary)] hover:bg-[var(--surface-low)]">
          ${icon('info', 'w-5 h-5')}
        </button>
      </div>
    </header>

    <main class="pt-20 pb-32 px-4 max-w-4xl mx-auto space-y-6">
      <section class="pt-2">
        <p class="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">${BRAND_INFO.developer} • ${BRAND_INFO.appName}</p>
        <h1 class="text-3xl font-bold tracking-tight text-[var(--on-surface)] mt-1">${getGreeting()}</h1>
        <p class="text-sm text-[var(--on-surface-variant)] mt-1">Create or scan QR codes offline with zero tracking.</p>
      </section>

      <section>
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-xs font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">Quick Generate</h2>
        </div>
        <div class="flex gap-3 overflow-x-auto pb-2 hide-scrollbar -mx-4 px-4">
          ${quickCats
            .map((cat, idx) => {
              const meta = getCategoryMeta(cat);
              const primaryCard = idx === 0;
              return `
                <button data-quick-cat="${cat}" class="flex-none w-28 aspect-square rounded-2xl p-3 flex flex-col items-center justify-center gap-2 shadow-sm active:scale-95 transition-transform ${
                primaryCard
                  ? 'bg-[#2563eb] text-white'
                  : 'bg-[var(--surface-high)] text-[var(--primary)]'
              }">
                  <div class="w-10 h-10 rounded-full ${primaryCard ? 'bg-white/20' : 'bg-[var(--primary)]/10'} flex items-center justify-center">
                    ${icon(meta.icon, 'w-5 h-5')}
                  </div>
                  <span class="text-xs font-semibold">${meta.label}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </section>

      <section class="space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-xs font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">Recent Activity</h2>
          <button id="view-all-history" class="text-xs font-semibold text-[var(--primary)] hover:underline">View All</button>
        </div>

        ${
          recent.length === 0
            ? `
          <div class="p-8 rounded-3xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/25 text-center space-y-3">
            <div class="w-14 h-14 rounded-2xl bg-[var(--surface-low)] text-[var(--primary)] flex items-center justify-center mx-auto">
              ${icon('add_box', 'w-7 h-7')}
            </div>
            <div>
              <p class="font-semibold text-[var(--on-surface)]">No QR codes yet</p>
              <p class="text-xs text-[var(--on-surface-variant)] mt-1">Tap Quick Generate above or Scan below to get started.</p>
            </div>
          </div>
        `
            : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${recent
              .map((item) => {
                const meta = getCategoryMeta(item.category);
                return `
                  <button data-open-history="${item.id}" class="text-left flex items-center p-3.5 bg-[var(--surface-card)] rounded-2xl shadow-sm border border-[var(--outline-variant)]/25 hover:border-[var(--primary)]/40 transition-colors">
                    <div class="w-12 h-12 rounded-xl bg-[var(--surface-low)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      ${icon(meta.icon, 'w-6 h-6')}
                    </div>
                    <div class="ml-3.5 flex-1 min-w-0">
                      <h3 class="font-semibold text-sm text-[var(--on-surface)] truncate">${escapeHtml(item.title)}</h3>
                      <p class="text-xs text-[var(--on-surface-variant)] truncate">${escapeHtml(item.subtitle)}</p>
                      <span class="text-[11px] text-[var(--outline)] mt-0.5 block">${formatRelativeTime(item.updatedAt)} • ${item.source === 'scanned' ? 'Scanned' : meta.label}</span>
                    </div>
                    <span class="text-[var(--on-surface-variant)] ml-2">${icon('chevron_right', 'w-5 h-5')}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        `
        }
      </section>

      <section class="rounded-3xl p-6 qr-gradient-bg text-white shadow-lg flex items-center justify-between gap-4">
        <div class="space-y-1.5">
          <span class="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider bg-white/15 px-2.5 py-1 rounded-full">
            ${icon('shield', 'w-3.5 h-3.5')} Privacy-First
          </span>
          <h2 class="text-xl font-bold">100% Offline Studio</h2>
          <p class="text-xs text-white/85 max-w-sm">Your QR codes, Wi-Fi passwords, and scan history never leave your device.</p>
        </div>
        <button id="home-create-cta" class="shrink-0 px-4 py-2.5 rounded-full bg-white text-[#004ac6] text-xs font-bold shadow active:scale-95 transition-transform">
          Create QR
        </button>
      </section>
    </main>
  `;
}

function renderDynamicFields(): string {
  const f = state.form;
  const inputCls =
    'w-full h-12 px-4 rounded-xl bg-[var(--surface-card)] text-sm text-[var(--on-surface)] border border-[var(--outline-variant)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/40';
  const labelCls = 'block text-xs font-semibold text-[var(--primary)] mb-1.5';

  switch (f.category) {
    case 'url':
      return `
        <div>
          <label class="${labelCls}" for="field-url">Website URL</label>
          <input id="field-url" type="url" value="${escapeHtml(f.url)}" placeholder="https://cloudexify.site" class="${inputCls}" />
        </div>
      `;
    case 'social':
      return `
        <div>
          <label class="${labelCls}" for="field-social">Social Profile URL</label>
          <input id="field-social" type="url" value="${escapeHtml(f.socialUrl)}" placeholder="https://github.com/..." class="${inputCls}" />
        </div>
      `;
    case 'text':
      return `
        <div>
          <label class="${labelCls}" for="field-text">Text Content</label>
          <textarea id="field-text" rows="3" placeholder="Enter any text, note, or code..." class="w-full p-3.5 rounded-xl bg-[var(--surface-card)] text-sm text-[var(--on-surface)] border border-[var(--outline-variant)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/40">${escapeHtml(f.text)}</textarea>
        </div>
      `;
    case 'wifi':
      return `
        <div class="space-y-3">
          <div>
            <label class="${labelCls}" for="field-wifi-ssid">Network Name (SSID)</label>
            <input id="field-wifi-ssid" type="text" value="${escapeHtml(f.wifi.ssid)}" placeholder="Cloudexify_5G" class="${inputCls}" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="${labelCls}" for="field-wifi-enc">Security</label>
              <select id="field-wifi-enc" class="${inputCls}">
                <option value="WPA" ${f.wifi.encryption === 'WPA' ? 'selected' : ''}>WPA / WPA2 / WPA3</option>
                <option value="WEP" ${f.wifi.encryption === 'WEP' ? 'selected' : ''}>WEP</option>
                <option value="nopass" ${f.wifi.encryption === 'nopass' ? 'selected' : ''}>No Password</option>
              </select>
            </div>
            <div>
              <label class="${labelCls}" for="field-wifi-pass">Password</label>
              <input id="field-wifi-pass" type="text" value="${escapeHtml(f.wifi.password)}" ${f.wifi.encryption === 'nopass' ? 'disabled' : ''} placeholder="Network password" class="${inputCls}" />
            </div>
          </div>
          <label class="flex items-center gap-2 text-xs text-[var(--on-surface-variant)] cursor-pointer">
            <input id="field-wifi-hidden" type="checkbox" ${f.wifi.hidden ? 'checked' : ''} class="rounded text-[var(--primary)]" />
            Hidden network
          </label>
        </div>
      `;
    case 'contact':
      return `
        <div class="space-y-3">
          <div>
            <label class="${labelCls}" for="field-contact-name">Full Name</label>
            <input id="field-contact-name" type="text" value="${escapeHtml(f.contact.fullName)}" placeholder="Alex Rivera" class="${inputCls}" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="${labelCls}" for="field-contact-org">Organization</label>
              <input id="field-contact-org" type="text" value="${escapeHtml(f.contact.organization)}" placeholder="Cloudexify" class="${inputCls}" />
            </div>
            <div>
              <label class="${labelCls}" for="field-contact-phone">Phone</label>
              <input id="field-contact-phone" type="tel" value="${escapeHtml(f.contact.phone)}" placeholder="+1 555 010 9988" class="${inputCls}" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="${labelCls}" for="field-contact-email">Email</label>
              <input id="field-contact-email" type="email" value="${escapeHtml(f.contact.email)}" placeholder="hello@cloudexify.site" class="${inputCls}" />
            </div>
            <div>
              <label class="${labelCls}" for="field-contact-web">Website</label>
              <input id="field-contact-web" type="url" value="${escapeHtml(f.contact.website)}" placeholder="https://cloudexify.site" class="${inputCls}" />
            </div>
          </div>
        </div>
      `;
    case 'phone':
      return `
        <div>
          <label class="${labelCls}" for="field-phone">Phone Number</label>
          <input id="field-phone" type="tel" value="${escapeHtml(f.phone)}" placeholder="+1 555 010 9988" class="${inputCls}" />
        </div>
      `;
    case 'sms':
      return `
        <div class="space-y-3">
          <div>
            <label class="${labelCls}" for="field-sms-phone">Recipient Phone</label>
            <input id="field-sms-phone" type="tel" value="${escapeHtml(f.sms.phone)}" placeholder="+1 555 010 9988" class="${inputCls}" />
          </div>
          <div>
            <label class="${labelCls}" for="field-sms-msg">Message</label>
            <textarea id="field-sms-msg" rows="2" placeholder="Hello!" class="w-full p-3.5 rounded-xl bg-[var(--surface-card)] text-sm text-[var(--on-surface)] border border-[var(--outline-variant)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/40">${escapeHtml(f.sms.message)}</textarea>
          </div>
        </div>
      `;
    case 'email':
      return `
        <div class="space-y-3">
          <div>
            <label class="${labelCls}" for="field-email-to">Recipient Email</label>
            <input id="field-email-to" type="email" value="${escapeHtml(f.email.to)}" placeholder="hello@cloudexify.site" class="${inputCls}" />
          </div>
          <div>
            <label class="${labelCls}" for="field-email-sub">Subject</label>
            <input id="field-email-sub" type="text" value="${escapeHtml(f.email.subject)}" placeholder="Inquiry" class="${inputCls}" />
          </div>
          <div>
            <label class="${labelCls}" for="field-email-body">Body</label>
            <textarea id="field-email-body" rows="2" placeholder="Message..." class="w-full p-3.5 rounded-xl bg-[var(--surface-card)] text-sm text-[var(--on-surface)] border border-[var(--outline-variant)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/40">${escapeHtml(f.email.body)}</textarea>
          </div>
        </div>
      `;
    case 'location':
      return `
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="${labelCls}" for="field-loc-lat">Latitude</label>
            <input id="field-loc-lat" type="number" step="any" value="${escapeHtml(f.location.latitude)}" placeholder="37.7749" class="${inputCls}" />
          </div>
          <div>
            <label class="${labelCls}" for="field-loc-lng">Longitude</label>
            <input id="field-loc-lng" type="number" step="any" value="${escapeHtml(f.location.longitude)}" placeholder="-122.4194" class="${inputCls}" />
          </div>
        </div>
      `;
  }
}

function renderGenerate(): string {
  const categories: QrCategory[] = ['url', 'wifi', 'contact', 'text', 'phone', 'sms', 'email', 'location', 'social'];
  const validation = buildQrPayload(state.form);
  const contrast = validateQrContrast(
    state.style.fgColor,
    state.style.bgColor,
    state.style.transparentBg,
    state.style.fgColorEnd,
    state.style.useGradient
  );
  const effectiveEc = getEffectiveErrorCorrection(state.style);
  const previewSvg = validation.valid ? renderQrSvg(validation.payload, state.style, 260) : '';

  return `
    <header class="fixed top-0 left-0 right-0 z-30 glass-bar border-b border-[var(--outline-variant)]/20 pt-safe">
      <div class="flex items-center justify-between px-4 h-16 max-w-4xl mx-auto">
        <div class="flex items-center gap-2.5">
          <img src="./logo.svg" alt="QR Studio" class="w-8 h-8 rounded-lg" />
          <h1 class="text-lg font-bold text-[var(--on-surface)]">${state.editingId ? 'Edit QR Design' : 'Create QR Code'}</h1>
        </div>
        ${
          state.editingId
            ? `<button id="cancel-edit-btn" class="text-xs font-semibold text-[var(--primary)] px-3 py-1.5 rounded-full bg-[var(--surface-low)]">New Design</button>`
            : `<span class="text-xs font-medium text-[var(--on-surface-variant)]">EC: ${effectiveEc}</span>`
        }
      </div>
    </header>

    <main class="pt-20 pb-36 px-4 max-w-4xl mx-auto space-y-6">
      <section>
        <h2 class="text-xs font-semibold uppercase tracking-wider text-[var(--on-surface-variant)] mb-3">Choose Category</h2>
        <div class="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
          ${categories
            .map((cat) => {
              const meta = getCategoryMeta(cat);
              const active = state.form.category === cat;
              return `
                <button data-cat="${cat}" class="p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-xs font-semibold transition-all active:scale-95 ${
                active
                  ? 'bg-[#2563eb] text-white border-[#004ac6] shadow-md'
                  : 'bg-[var(--surface-low)] text-[var(--on-surface)] border-[var(--outline-variant)]/30 hover:border-[var(--primary)]/50'
              }">
                  ${icon(meta.icon, 'w-5 h-5')}
                  <span>${meta.label}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </section>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div class="space-y-5">
          <section class="p-5 rounded-3xl bg-[var(--surface-low)] border border-[var(--outline-variant)]/25 space-y-4">
            <h3 class="font-semibold text-sm flex items-center gap-2 text-[var(--on-surface)]">
              <span class="text-[var(--primary)]">${icon('edit', 'w-4 h-4')}</span>
              Content
            </h3>
            ${renderDynamicFields()}
            ${
              !validation.valid && validation.error
                ? `<p class="text-xs font-medium text-[var(--error)] flex items-center gap-1.5">${icon('warning', 'w-4 h-4')} ${escapeHtml(validation.error)}</p>`
                : ''
            }
          </section>

          <section class="p-5 rounded-3xl bg-[var(--surface-low)] border border-[var(--outline-variant)]/25 space-y-4">
            <h3 class="font-semibold text-sm flex items-center gap-2 text-[var(--on-surface)]">
              <span class="text-[var(--primary)]">${icon('palette', 'w-4 h-4')}</span>
              Colors &amp; Style
            </h3>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs text-[var(--on-surface-variant)] mb-1.5">Foreground</label>
                <div class="flex items-center gap-2.5 p-2 rounded-xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/30">
                  <input id="style-fg" type="color" value="${state.style.fgColor}" class="w-8 h-8 rounded cursor-pointer border-0 bg-transparent" />
                  <span class="text-xs font-mono uppercase">${state.style.fgColor}</span>
                </div>
              </div>
              <div>
                <label class="block text-xs text-[var(--on-surface-variant)] mb-1.5">Background</label>
                <div class="flex items-center gap-2.5 p-2 rounded-xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/30">
                  <input id="style-bg" type="color" value="${state.style.bgColor}" ${state.style.transparentBg ? 'disabled' : ''} class="w-8 h-8 rounded cursor-pointer border-0 bg-transparent" />
                  <span class="text-xs font-mono uppercase">${state.style.transparentBg ? 'TRANS' : state.style.bgColor}</span>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap gap-4 items-center">
              <label class="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input id="style-gradient" type="checkbox" ${state.style.useGradient ? 'checked' : ''} class="rounded text-[var(--primary)]" />
                Gradient Foreground
              </label>
              <label class="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input id="style-transparent" type="checkbox" ${state.style.transparentBg ? 'checked' : ''} class="rounded text-[var(--primary)]" />
                Transparent Background
              </label>
            </div>

            ${
              state.style.useGradient
                ? `
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs text-[var(--on-surface-variant)] mb-1.5">Gradient End Color</label>
                  <div class="flex items-center gap-2.5 p-2 rounded-xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/30">
                    <input id="style-fg-end" type="color" value="${state.style.fgColorEnd}" class="w-8 h-8 rounded cursor-pointer border-0 bg-transparent" />
                    <span class="text-xs font-mono uppercase">${state.style.fgColorEnd}</span>
                  </div>
                </div>
                <div>
                  <label class="block text-xs text-[var(--on-surface-variant)] mb-1.5">Angle (${state.style.gradientAngle}°)</label>
                  <input id="style-grad-angle" type="range" min="0" max="360" step="15" value="${state.style.gradientAngle}" class="w-full mt-2 accent-[#2563eb]" />
                </div>
              </div>
            `
                : ''
            }

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs text-[var(--on-surface-variant)] mb-1.5">Module Shape</label>
                <select id="style-module" class="w-full h-10 px-3 rounded-xl bg-[var(--surface-card)] text-xs font-medium border border-[var(--outline-variant)]/30">
                  <option value="square" ${state.style.moduleStyle === 'square' ? 'selected' : ''}>Classic Square</option>
                  <option value="rounded" ${state.style.moduleStyle === 'rounded' ? 'selected' : ''}>Rounded</option>
                  <option value="dots" ${state.style.moduleStyle === 'dots' ? 'selected' : ''}>Circular Dots</option>
                </select>
              </div>
              <div>
                <label class="block text-xs text-[var(--on-surface-variant)] mb-1.5">Corner Eyes</label>
                <select id="style-eye" class="w-full h-10 px-3 rounded-xl bg-[var(--surface-card)] text-xs font-medium border border-[var(--outline-variant)]/30">
                  <option value="rounded" ${state.style.eyeStyle === 'rounded' ? 'selected' : ''}>Rounded</option>
                  <option value="square" ${state.style.eyeStyle === 'square' ? 'selected' : ''}>Square</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs text-[var(--on-surface-variant)] mb-1.5">Error Correction ${state.style.logoDataUrl ? '(Auto H)' : ''}</label>
                <select id="style-ec" ${state.style.logoDataUrl ? 'disabled' : ''} class="w-full h-10 px-3 rounded-xl bg-[var(--surface-card)] text-xs font-medium border border-[var(--outline-variant)]/30">
                  <option value="L" ${effectiveEc === 'L' ? 'selected' : ''}>L (7%)</option>
                  <option value="M" ${effectiveEc === 'M' ? 'selected' : ''}>M (15%)</option>
                  <option value="Q" ${effectiveEc === 'Q' ? 'selected' : ''}>Q (25%)</option>
                  <option value="H" ${effectiveEc === 'H' ? 'selected' : ''}>H (30%)</option>
                </select>
              </div>
              <div>
                <label class="block text-xs text-[var(--on-surface-variant)] mb-1.5">Center Logo</label>
                <div class="flex gap-2">
                  <label class="flex-1 h-10 px-3 rounded-xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/30 flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--primary)] cursor-pointer hover:bg-[var(--surface-high)]">
                    ${icon('image', 'w-4 h-4')}
                    <span>${state.style.logoDataUrl ? 'Change' : 'Upload'}</span>
                    <input id="logo-file-input" type="file" accept="image/*" class="hidden" />
                  </label>
                  ${
                    state.style.logoDataUrl
                      ? `<button id="remove-logo-btn" class="h-10 px-3 rounded-xl bg-[var(--error-container)] text-[var(--error)] text-xs font-semibold">Remove</button>`
                      : ''
                  }
                </div>
              </div>
            </div>

            ${
              state.style.logoDataUrl
                ? `
              <div>
                <label class="block text-xs text-[var(--on-surface-variant)] mb-1">Logo Size (${Math.round(state.style.logoSizeRatio * 100)}%)</label>
                <input id="logo-size-range" type="range" min="14" max="26" value="${Math.round(state.style.logoSizeRatio * 100)}" class="w-full accent-[#2563eb]" />
              </div>
            `
                : ''
            }

            <div class="p-3 rounded-2xl text-xs font-medium flex items-center gap-2 ${
              contrast.level === 'poor'
                ? 'bg-[var(--error-container)] text-[var(--error)]'
                : 'bg-[var(--surface-card)] text-[var(--on-surface-variant)]'
            }">
              <span>${contrast.level === 'poor' ? icon('warning', 'w-4 h-4') : icon('check', 'w-4 h-4 text-emerald-600')}</span>
              <span>${escapeHtml(contrast.message)}</span>
            </div>
          </section>
        </div>

        <section class="p-6 rounded-3xl bg-[var(--surface-high)] flex flex-col items-center justify-center space-y-5 lg:sticky lg:top-24">
          <div class="flex items-center justify-between w-full">
            <h3 class="font-semibold text-sm text-[var(--on-surface)]">Live Preview</h3>
            <span class="text-xs px-2.5 py-1 rounded-full bg-[var(--surface-card)] text-[var(--primary)] font-semibold">EC: ${effectiveEc}</span>
          </div>

          <div class="p-4 rounded-3xl shadow-xl ${state.style.transparentBg ? 'checker-bg' : 'bg-white'}">
            ${
              validation.valid
                ? `<div id="qr-live-svg" class="w-60 h-60 flex items-center justify-center">${previewSvg}</div>`
                : `<div class="w-60 h-60 flex flex-col items-center justify-center text-center p-4 text-slate-500 text-xs gap-2">${icon('warning', 'w-8 h-8 text-amber-500')}<span>Enter valid content to preview your QR code</span></div>`
            }
          </div>

          <div class="w-full grid grid-cols-2 gap-3">
            <button id="save-history-btn" ${!validation.valid ? 'disabled' : ''} class="h-12 rounded-2xl bg-[var(--surface-card)] text-[var(--primary)] font-semibold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-40 active:scale-95 transition-transform">
              ${icon('star', 'w-4 h-4')}
              <span>${state.editingId ? 'Update' : 'Save'}</span>
            </button>
            <button id="open-export-btn" ${!validation.valid ? 'disabled' : ''} class="h-12 rounded-2xl qr-gradient-bg text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg disabled:opacity-40 active:scale-95 transition-transform">
              ${icon('download', 'w-4 h-4')}
              <span>Export</span>
            </button>
          </div>
        </section>
      </div>
    </main>
  `;
}

function renderScanner(): string {
  return `
    <header class="fixed top-0 left-0 right-0 z-30 glass-bar border-b border-[var(--outline-variant)]/20 pt-safe">
      <div class="flex items-center justify-between px-4 h-16 max-w-4xl mx-auto">
        <div class="flex items-center gap-2.5">
          <img src="./logo.svg" alt="QR Studio" class="w-8 h-8 rounded-lg" />
          <h1 class="text-lg font-bold text-[var(--on-surface)]">QR Scanner</h1>
        </div>
        ${
          state.cameraActive
            ? `<button id="toggle-torch-btn" class="px-3 py-1.5 rounded-full bg-[var(--surface-low)] text-xs font-semibold flex items-center gap-1.5 text-[var(--primary)]">${icon('flash', 'w-4 h-4')} ${state.torchEnabled ? 'Flash On' : 'Flash'}</button>`
            : ''
        }
      </div>
    </header>

    <main class="pt-20 pb-32 px-4 max-w-xl mx-auto flex flex-col items-center space-y-5">
      <div class="relative w-full aspect-square max-w-sm rounded-3xl overflow-hidden bg-[#0b1c30] shadow-2xl flex items-center justify-center">
        ${
          state.cameraActive
            ? `
          <video id="scanner-video" class="w-full h-full object-cover" playsinline muted></video>
          <canvas id="scanner-canvas" class="hidden"></canvas>
          <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div class="w-56 h-56 relative rounded-3xl border-2 border-white/30">
              <div class="absolute -top-1 -left-1 w-8 h-8 border-t-4 border-l-4 border-[#60a5fa] rounded-tl-2xl"></div>
              <div class="absolute -top-1 -right-1 w-8 h-8 border-t-4 border-r-4 border-[#60a5fa] rounded-tr-2xl"></div>
              <div class="absolute -bottom-1 -left-1 w-8 h-8 border-b-4 border-l-4 border-[#60a5fa] rounded-bl-2xl"></div>
              <div class="absolute -bottom-1 -right-1 w-8 h-8 border-b-4 border-r-4 border-[#60a5fa] rounded-br-2xl"></div>
              <div class="absolute left-2 right-2 h-0.5 bg-[#60a5fa] shadow-[0_0_12px_#60a5fa] animate-laser"></div>
            </div>
          </div>
        `
            : `
          <div class="p-6 text-center text-white space-y-4">
            <div class="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center mx-auto text-[#60a5fa]">
              ${icon('scan', 'w-8 h-8')}
            </div>
            <div class="space-y-1">
              <p class="font-semibold text-base">Ready to Scan</p>
              <p class="text-xs text-white/75">Camera access is only requested when you tap Start Camera. All scanning runs offline.</p>
            </div>
            ${
              state.cameraError
                ? `<p class="text-xs text-amber-300 bg-amber-950/50 p-3 rounded-xl">${escapeHtml(state.cameraError)}</p>`
                : ''
            }
          </div>
        `
        }
      </div>

      <div class="w-full max-w-sm grid grid-cols-1 gap-3">
        ${
          state.cameraActive
            ? `<button id="stop-camera-btn" class="h-13 rounded-2xl bg-[var(--error-container)] text-[var(--error)] font-semibold text-sm flex items-center justify-center gap-2">Stop Camera</button>`
            : `<button id="start-camera-btn" class="h-13 rounded-2xl qr-gradient-bg text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-transform">${icon('scan', 'w-5 h-5')} Start Camera Scanner</button>`
        }
        <label class="h-13 rounded-2xl bg-[var(--surface-low)] border border-[var(--outline-variant)]/40 text-[var(--on-surface)] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer hover:bg-[var(--surface-high)]">
          ${icon('upload', 'w-5 h-5 text-[var(--primary)]')}
          <span>Scan from Image / Gallery</span>
          <input id="scan-image-input" type="file" accept="image/*" class="hidden" />
        </label>
      </div>
    </main>
  `;
}

function renderHistory(): string {
  const filters: Array<{ key: HistoryFilter; label: string }> = [
    { key: 'all', label: 'All' },
    { key: 'generated', label: 'Generated' },
    { key: 'scanned', label: 'Scanned' },
    { key: 'favorites', label: 'Favorites' },
  ];

  const items = state.history.filter((item) => {
    if (state.historyFilter === 'generated' && item.source !== 'generated') return false;
    if (state.historyFilter === 'scanned' && item.source !== 'scanned') return false;
    if (state.historyFilter === 'favorites' && !item.isFavorite) return false;
    if (state.searchQuery.trim()) {
      const q = state.searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.payload.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return `
    <header class="fixed top-0 left-0 right-0 z-30 glass-bar border-b border-[var(--outline-variant)]/20 pt-safe">
      <div class="flex items-center justify-between px-4 h-16 max-w-4xl mx-auto">
        <h1 class="text-lg font-bold text-[var(--on-surface)]">History &amp; Saved</h1>
        <span class="text-xs font-semibold text-[var(--primary)]">${state.history.length} saved</span>
      </div>
    </header>

    <main class="pt-20 pb-32 px-4 max-w-4xl mx-auto space-y-4">
      <div class="relative">
        <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--on-surface-variant)] pointer-events-none">${icon('search', 'w-4 h-4')}</span>
        <input id="history-search" type="text" value="${escapeHtml(state.searchQuery)}" placeholder="Filter saved QR codes..." class="w-full h-11 pl-10 pr-4 rounded-2xl bg-[var(--surface-low)] text-sm text-[var(--on-surface)] border border-[var(--outline-variant)]/30 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30" />
      </div>

      <div class="flex gap-2 overflow-x-auto hide-scrollbar">
        ${filters
          .map(
            (f) => `
          <button data-history-filter="${f.key}" class="px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition-colors ${
              state.historyFilter === f.key
                ? 'bg-[#2563eb] text-white'
                : 'bg-[var(--surface-low)] text-[var(--on-surface-variant)]'
            }">${f.label}</button>
        `
          )
          .join('')}
      </div>

      ${
        items.length === 0
          ? `
        <div class="p-10 rounded-3xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/25 text-center space-y-2">
          <p class="font-semibold text-[var(--on-surface)]">No matching QR codes</p>
          <p class="text-xs text-[var(--on-surface-variant)]">Generated and scanned QR codes appear here locally on your device.</p>
        </div>
      `
          : `
        <div class="space-y-3">
          ${items
            .map((item) => {
              const meta = getCategoryMeta(item.category);
              return `
                <div class="p-4 rounded-2xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/25 shadow-sm flex items-center gap-3">
                  <div class="w-12 h-12 rounded-xl bg-[var(--surface-low)] text-[var(--primary)] flex items-center justify-center shrink-0">
                    ${icon(meta.icon, 'w-6 h-6')}
                  </div>
                  <div class="flex-1 min-w-0">
                    <h3 class="font-semibold text-sm text-[var(--on-surface)] truncate">${escapeHtml(item.title)}</h3>
                    <p class="text-xs text-[var(--on-surface-variant)] truncate">${escapeHtml(item.subtitle)}</p>
                    <span class="text-[11px] text-[var(--outline)]">${formatRelativeTime(item.updatedAt)} • ${item.source === 'scanned' ? 'Scanned' : 'Generated'}</span>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button data-fav-id="${item.id}" aria-label="Toggle favorite" class="p-2 rounded-xl hover:bg-[var(--surface-low)] ${item.isFavorite ? 'text-amber-500' : 'text-[var(--outline)]'}">
                      ${icon(item.isFavorite ? 'star_filled' : 'star', 'w-4 h-4')}
                    </button>
                    <button data-edit-id="${item.id}" aria-label="Open in editor" class="p-2 rounded-xl hover:bg-[var(--surface-low)] text-[var(--primary)]">
                      ${icon('edit', 'w-4 h-4')}
                    </button>
                    <button data-share-id="${item.id}" aria-label="Share" class="p-2 rounded-xl hover:bg-[var(--surface-low)] text-[var(--on-surface-variant)]">
                      ${icon('share', 'w-4 h-4')}
                    </button>
                    <button data-delete-id="${item.id}" aria-label="Delete" class="p-2 rounded-xl hover:bg-[var(--error-container)] text-[var(--error)]">
                      ${icon('delete', 'w-4 h-4')}
                    </button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `
      }
    </main>
  `;
}

function renderSettings(): string {
  const s = state.settings;
  return `
    <header class="fixed top-0 left-0 right-0 z-30 glass-bar border-b border-[var(--outline-variant)]/20 pt-safe">
      <div class="flex items-center justify-between px-4 h-16 max-w-4xl mx-auto">
        <h1 class="text-lg font-bold text-[var(--on-surface)]">Settings</h1>
        <span class="text-xs text-[var(--on-surface-variant)]">v${BRAND_INFO.version}</span>
      </div>
    </header>

    <main class="pt-20 pb-32 px-4 max-w-2xl mx-auto space-y-5">
      <section class="p-5 rounded-3xl qr-gradient-bg text-white flex items-center gap-4 shadow-lg">
        <img src="./logo.svg" alt="QR Studio" class="w-14 h-14 rounded-2xl shadow-md" />
        <div>
          <h2 class="text-lg font-bold">${BRAND_INFO.appName}</h2>
          <p class="text-xs text-white/85">All features unlocked • Free &amp; Offline by ${BRAND_INFO.developer}</p>
        </div>
      </section>

      <section class="p-5 rounded-3xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/25 space-y-4">
        <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">Preferences</h3>

        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <span class="text-[var(--primary)]">${icon('dark_mode', 'w-5 h-5')}</span>
            <div>
              <p class="text-sm font-semibold">Dark Mode</p>
              <p class="text-xs text-[var(--on-surface-variant)]">Deep navy-charcoal theme</p>
            </div>
          </div>
          <input id="setting-theme" type="checkbox" ${s.theme === 'dark' ? 'checked' : ''} class="w-5 h-5 rounded accent-[#2563eb] cursor-pointer" />
        </div>

        <div class="flex items-center justify-between">
          <div>
            <p class="text-sm font-semibold">Haptic Feedback</p>
            <p class="text-xs text-[var(--on-surface-variant)]">Subtle vibration on scan &amp; save</p>
          </div>
          <input id="setting-haptics" type="checkbox" ${s.hapticsEnabled ? 'checked' : ''} class="w-5 h-5 rounded accent-[#2563eb] cursor-pointer" />
        </div>

        <div class="grid grid-cols-2 gap-3 pt-1">
          <div>
            <label class="block text-xs text-[var(--on-surface-variant)] mb-1">Default Export Format</label>
            <select id="setting-format" class="w-full h-10 px-3 rounded-xl bg-[var(--surface-low)] text-xs font-semibold border border-[var(--outline-variant)]/30">
              <option value="png" ${s.defaultExportFormat === 'png' ? 'selected' : ''}>PNG</option>
              <option value="svg" ${s.defaultExportFormat === 'svg' ? 'selected' : ''}>SVG (Vector)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs text-[var(--on-surface-variant)] mb-1">Default PNG Resolution</label>
            <select id="setting-size" class="w-full h-10 px-3 rounded-xl bg-[var(--surface-low)] text-xs font-semibold border border-[var(--outline-variant)]/30">
              <option value="512" ${s.defaultExportSize === 512 ? 'selected' : ''}>512 × 512</option>
              <option value="1024" ${s.defaultExportSize === 1024 ? 'selected' : ''}>1024 × 1024</option>
              <option value="2048" ${s.defaultExportSize === 2048 ? 'selected' : ''}>2048 × 2048</option>
              <option value="4096" ${s.defaultExportSize === 4096 ? 'selected' : ''}>4096 × 4096</option>
            </select>
          </div>
        </div>
      </section>

      <section class="p-5 rounded-3xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/25 space-y-2">
        <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--on-surface-variant)] mb-2">Legal &amp; Support</h3>
        ${(['privacy', 'terms', 'support', 'about'] as LegalTab[])
          .map((tab) => {
            const labels: Record<LegalTab, string> = {
              privacy: 'Privacy Policy',
              terms: 'Terms & Conditions',
              support: 'Support & FAQ',
              about: 'About Cloudexify',
            };
            return `
              <button data-legal-tab="${tab}" class="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-[var(--surface-low)] text-sm font-medium text-[var(--on-surface)]">
                <span>${labels[tab]}</span>
                ${icon('chevron_right', 'w-4 h-4 text-[var(--outline)]')}
              </button>
            `;
          })
          .join('')}
      </section>

      <section class="p-5 rounded-3xl bg-[var(--surface-card)] border border-[var(--outline-variant)]/25 flex items-center justify-between">
        <div>
          <p class="text-sm font-semibold text-[var(--error)]">Clear Local History</p>
          <p class="text-xs text-[var(--on-surface-variant)]">Remove all ${state.history.length} saved &amp; scanned items</p>
        </div>
        <button id="clear-history-btn" class="px-4 py-2 rounded-xl bg-[var(--error-container)] text-[var(--error)] text-xs font-semibold">Clear All</button>
      </section>
    </main>
  `;
}

function renderExportModal(): string {
  if (!state.exportModalOpen) return '';
  const resolutions: ExportResolution[] = [512, 1024, 2048, 4096];

  return `
    <div class="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div class="w-full max-w-md bg-[var(--surface-card)] rounded-t-3xl sm:rounded-3xl p-6 space-y-5 shadow-2xl">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-bold text-[var(--on-surface)]">Export QR Code</h2>
          <button id="close-export-btn" class="p-2 rounded-full hover:bg-[var(--surface-low)]">${icon('close', 'w-5 h-5')}</button>
        </div>

        <div>
          <label class="block text-xs font-semibold text-[var(--on-surface-variant)] mb-1.5">File Name</label>
          <input id="export-filename" type="text" value="${escapeHtml(state.exportFilename)}" class="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-low)] text-sm border border-[var(--outline-variant)]/30" />
        </div>

        <div>
          <label class="block text-xs font-semibold text-[var(--on-surface-variant)] mb-1.5">Format</label>
          <div class="grid grid-cols-2 gap-2.5">
            <button data-export-format="png" class="h-11 rounded-xl font-semibold text-sm border ${state.exportFormat === 'png' ? 'bg-[#2563eb] text-white border-[#004ac6]' : 'bg-[var(--surface-low)] border-[var(--outline-variant)]/30'}">PNG Image</button>
            <button data-export-format="svg" class="h-11 rounded-xl font-semibold text-sm border ${state.exportFormat === 'svg' ? 'bg-[#2563eb] text-white border-[#004ac6]' : 'bg-[var(--surface-low)] border-[var(--outline-variant)]/30'}">SVG Vector</button>
          </div>
        </div>

        ${
          state.exportFormat === 'png'
            ? `
          <div>
            <label class="block text-xs font-semibold text-[var(--on-surface-variant)] mb-1.5">Resolution</label>
            <div class="grid grid-cols-4 gap-2">
              ${resolutions
                .map(
                  (r) => `
                <button data-export-size="${r}" class="h-10 rounded-xl text-xs font-semibold border ${state.exportSize === r ? 'bg-[#2563eb] text-white border-[#004ac6]' : 'bg-[var(--surface-low)] border-[var(--outline-variant)]/30'}">${r}px</button>
              `
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }

        <div class="grid grid-cols-2 gap-3 pt-2">
          <button id="do-save-export" ${state.exportBusy ? 'disabled' : ''} class="h-12 rounded-2xl bg-[var(--surface-low)] text-[var(--primary)] font-semibold text-sm flex items-center justify-center gap-2">
            ${icon('download', 'w-4 h-4')}
            <span>${state.exportBusy ? 'Working…' : 'Save File'}</span>
          </button>
          <button id="do-share-export" ${state.exportBusy ? 'disabled' : ''} class="h-12 rounded-2xl qr-gradient-bg text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg">
            ${icon('share', 'w-4 h-4')}
            <span>Share</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderScanResultModal(): string {
  const res = state.scanResult;
  if (!res) return '';
  return `
    <div class="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div class="w-full max-w-md bg-[var(--surface-card)] rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl">
        <div class="flex items-center justify-between">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">Scanned ${getCategoryMeta(res.category).label}</span>
            <h2 class="text-lg font-bold text-[var(--on-surface)] break-all">${escapeHtml(res.title)}</h2>
          </div>
          <button id="close-scan-result" class="p-2 rounded-full hover:bg-[var(--surface-low)]">${icon('close', 'w-5 h-5')}</button>
        </div>

        <div class="space-y-2 max-h-60 overflow-y-auto">
          ${res.details
            .map(
              (d) => `
            <div class="p-3 rounded-2xl bg-[var(--surface-low)]">
              <p class="text-[11px] font-semibold text-[var(--on-surface-variant)]">${escapeHtml(d.label)}</p>
              <p class="text-sm text-[var(--on-surface)] break-all mt-0.5">${escapeHtml(d.value)}</p>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="grid grid-cols-2 gap-3 pt-2">
          <button id="copy-scan-result" class="h-12 rounded-2xl bg-[var(--surface-low)] text-[var(--primary)] font-semibold text-sm flex items-center justify-center gap-2">
            ${icon('copy', 'w-4 h-4')}
            <span>Copy</span>
          </button>
          ${
            res.actionUrl
              ? `<a href="${escapeHtml(res.actionUrl)}" target="_blank" rel="noopener noreferrer" class="h-12 rounded-2xl qr-gradient-bg text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg">${icon('open_external', 'w-4 h-4')}<span>${escapeHtml(res.actionLabel ?? 'Open')}</span></a>`
              : `<button id="share-scan-result" class="h-12 rounded-2xl qr-gradient-bg text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg">${icon('share', 'w-4 h-4')}<span>Share</span></button>`
          }
        </div>
      </div>
    </div>
  `;
}

function renderLegalModal(): string {
  if (!state.legalModalTab) return '';
  const titles: Record<LegalTab, string> = {
    privacy: 'Privacy Policy',
    terms: 'Terms & Conditions',
    support: 'Support & FAQ',
    about: 'About Cloudexify',
  };
  return `
    <div class="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div class="w-full max-w-lg bg-[var(--surface-card)] rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
        <div class="flex items-center justify-between shrink-0">
          <h2 class="text-lg font-bold text-[var(--on-surface)]">${titles[state.legalModalTab]}</h2>
          <button id="close-legal-modal" class="p-2 rounded-full hover:bg-[var(--surface-low)]">${icon('close', 'w-5 h-5')}</button>
        </div>
        <div class="overflow-y-auto pr-1">
          ${getLegalHtml(state.legalModalTab)}
        </div>
      </div>
    </div>
  `;
}

function renderBottomNav(): string {
  const navBtn = (route: Route, label: string, ic: IconName) => {
    const active = state.route === route;
    return `
      <button data-nav="${route}" class="flex flex-col items-center justify-center px-3 py-1.5 rounded-2xl transition-all active:scale-90 ${
      active ? 'bg-[#2563eb] text-white' : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-low)]'
    }">
        ${icon(ic, 'w-5 h-5')}
        <span class="text-[11px] font-medium mt-0.5">${label}</span>
      </button>
    `;
  };

  return `
    <div class="fixed bottom-20 left-1/2 -translate-x-1/2 z-40">
      <button data-nav="scanner" aria-label="Scan QR Code" class="w-16 h-16 rounded-3xl qr-gradient-bg text-white fab-shadow flex flex-col items-center justify-center active:scale-90 transition-transform ${
    state.route === 'scanner' ? 'ring-4 ring-[#60a5fa]/40' : ''
  }">
        ${icon('scan', 'w-6 h-6')}
        <span class="text-[9px] font-bold uppercase tracking-wider mt-0.5">Scan</span>
      </button>
    </div>

    <nav class="fixed bottom-0 left-0 right-0 z-30 glass-bar border-t border-[var(--outline-variant)]/20 pb-safe">
      <div class="flex items-center justify-around h-20 max-w-4xl mx-auto px-2">
        ${navBtn('home', 'Home', 'home')}
        ${navBtn('generate', 'Generate', 'add_box')}
        <div class="w-14"></div>
        ${navBtn('history', 'History', 'history')}
        ${navBtn('settings', 'Settings', 'settings')}
      </div>
    </nav>
  `;
}

function render(): void {
  const app = document.getElementById('app');
  if (!app) return;

  if (state.showOnboarding) {
    app.innerHTML = renderOnboarding();
    bindOnboardingEvents();
    return;
  }

  let pageHtml = '';
  switch (state.route) {
    case 'home':
      pageHtml = renderHome();
      break;
    case 'generate':
      pageHtml = renderGenerate();
      break;
    case 'scanner':
      pageHtml = renderScanner();
      break;
    case 'history':
      pageHtml = renderHistory();
      break;
    case 'settings':
      pageHtml = renderSettings();
      break;
  }

  app.innerHTML = `
    ${pageHtml}
    ${renderBottomNav()}
    ${renderExportModal()}
    ${renderScanResultModal()}
    ${renderLegalModal()}
    <div id="toast-container" class="fixed top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none"></div>
  `;

  renderToast();
  bindEvents();
}

function bindOnboardingEvents(): void {
  const finish = () => {
    markOnboarded();
    state.showOnboarding = false;
    render();
  };
  document.getElementById('skip-onboarding')?.addEventListener('click', finish);
  document.getElementById('start-app-btn')?.addEventListener('click', finish);
}

function updateLivePreviewOnly(): void {
  const validation = buildQrPayload(state.form);
  const svgContainer = document.getElementById('qr-live-svg');
  if (svgContainer && validation.valid) {
    svgContainer.innerHTML = renderQrSvg(validation.payload, state.style, 260);
  }
}

function bindEvents(): void {
  // Bottom Nav + FAB
  document.querySelectorAll<HTMLElement>('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => {
      const r = el.dataset.nav as Route;
      if (r) navigate(r);
    });
  });

  // Home events
  document.getElementById('home-search')?.addEventListener('input', (e) => {
    state.searchQuery = (e.target as HTMLInputElement).value;
    render();
    const input = document.getElementById('home-search') as HTMLInputElement | null;
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });
  document.getElementById('home-about-btn')?.addEventListener('click', () => {
    state.legalModalTab = 'about';
    render();
  });
  document.getElementById('home-create-cta')?.addEventListener('click', () => navigate('generate'));
  document.getElementById('view-all-history')?.addEventListener('click', () => navigate('history'));
  document.querySelectorAll<HTMLElement>('[data-quick-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.form.category = btn.dataset.quickCat as QrCategory;
      state.editingId = null;
      navigate('generate');
    });
  });
  document.querySelectorAll<HTMLElement>('[data-open-history]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.history.find((h) => h.id === btn.dataset.openHistory);
      if (item) openHistoryItemInEditor(item);
    });
  });

  // Generate category selection
  document.querySelectorAll<HTMLElement>('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.form.category = btn.dataset.cat as QrCategory;
      render();
    });
  });

  document.getElementById('cancel-edit-btn')?.addEventListener('click', () => {
    state.editingId = null;
    state.form = structuredClone(DEFAULT_FORM_DATA);
    state.style = { ...DEFAULT_QR_STYLE, errorCorrection: state.settings.defaultErrorCorrection };
    render();
  });

  // Generate dynamic inputs (live update without losing focus)
  const bindInput = (id: string, setter: (val: string) => void) => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      setter((e.target as HTMLInputElement | HTMLTextAreaElement).value);
      updateLivePreviewOnly();
    });
  };

  bindInput('field-url', (v) => (state.form.url = v));
  bindInput('field-social', (v) => (state.form.socialUrl = v));
  bindInput('field-text', (v) => (state.form.text = v));
  bindInput('field-phone', (v) => (state.form.phone = v));
  bindInput('field-wifi-ssid', (v) => (state.form.wifi.ssid = v));
  bindInput('field-wifi-pass', (v) => (state.form.wifi.password = v));
  document.getElementById('field-wifi-enc')?.addEventListener('change', (e) => {
    state.form.wifi.encryption = (e.target as HTMLSelectElement).value as 'WPA' | 'WEP' | 'nopass';
    render();
  });
  document.getElementById('field-wifi-hidden')?.addEventListener('change', (e) => {
    state.form.wifi.hidden = (e.target as HTMLInputElement).checked;
    updateLivePreviewOnly();
  });
  bindInput('field-contact-name', (v) => (state.form.contact.fullName = v));
  bindInput('field-contact-org', (v) => (state.form.contact.organization = v));
  bindInput('field-contact-phone', (v) => (state.form.contact.phone = v));
  bindInput('field-contact-email', (v) => (state.form.contact.email = v));
  bindInput('field-contact-web', (v) => (state.form.contact.website = v));
  bindInput('field-sms-phone', (v) => (state.form.sms.phone = v));
  bindInput('field-sms-msg', (v) => (state.form.sms.message = v));
  bindInput('field-email-to', (v) => (state.form.email.to = v));
  bindInput('field-email-sub', (v) => (state.form.email.subject = v));
  bindInput('field-email-body', (v) => (state.form.email.body = v));
  bindInput('field-loc-lat', (v) => (state.form.location.latitude = v));
  bindInput('field-loc-lng', (v) => (state.form.location.longitude = v));

  // Style controls
  document.getElementById('style-fg')?.addEventListener('input', (e) => {
    state.style.fgColor = (e.target as HTMLInputElement).value;
    updateLivePreviewOnly();
  });
  document.getElementById('style-fg')?.addEventListener('change', () => render());
  document.getElementById('style-bg')?.addEventListener('input', (e) => {
    state.style.bgColor = (e.target as HTMLInputElement).value;
    updateLivePreviewOnly();
  });
  document.getElementById('style-bg')?.addEventListener('change', () => render());
  document.getElementById('style-gradient')?.addEventListener('change', (e) => {
    state.style.useGradient = (e.target as HTMLInputElement).checked;
    render();
  });
  document.getElementById('style-transparent')?.addEventListener('change', (e) => {
    state.style.transparentBg = (e.target as HTMLInputElement).checked;
    render();
  });
  document.getElementById('style-fg-end')?.addEventListener('input', (e) => {
    state.style.fgColorEnd = (e.target as HTMLInputElement).value;
    updateLivePreviewOnly();
  });
  document.getElementById('style-grad-angle')?.addEventListener('input', (e) => {
    state.style.gradientAngle = Number((e.target as HTMLInputElement).value);
    updateLivePreviewOnly();
  });
  document.getElementById('style-module')?.addEventListener('change', (e) => {
    state.style.moduleStyle = (e.target as HTMLSelectElement).value as ModuleStyle;
    render();
  });
  document.getElementById('style-eye')?.addEventListener('change', (e) => {
    state.style.eyeStyle = (e.target as HTMLSelectElement).value as EyeStyle;
    render();
  });
  document.getElementById('style-ec')?.addEventListener('change', (e) => {
    state.style.errorCorrection = (e.target as HTMLSelectElement).value as ErrorCorrectionLevel;
    render();
  });

  document.getElementById('logo-file-input')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Logo image must be under 2 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      state.style.logoDataUrl = String(reader.result ?? '');
      showToast('Logo embedded (Error Correction set to High)');
      render();
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('remove-logo-btn')?.addEventListener('click', () => {
    state.style.logoDataUrl = null;
    render();
  });

  document.getElementById('logo-size-range')?.addEventListener('input', (e) => {
    state.style.logoSizeRatio = Number((e.target as HTMLInputElement).value) / 100;
    updateLivePreviewOnly();
  });

  // Save to history
  document.getElementById('save-history-btn')?.addEventListener('click', () => {
    const validation = buildQrPayload(state.form);
    if (!validation.valid) {
      showToast(validation.error ?? 'Enter valid QR content first');
      return;
    }
    const now = Date.now();
    const item: HistoryItem = {
      id: state.editingId ?? `qr-${now}`,
      title: validation.title,
      subtitle: validation.payload,
      category: state.form.category,
      payload: validation.payload,
      style: structuredClone(state.style),
      formData: structuredClone(state.form),
      source: 'generated',
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
    };
    state.history = addHistoryItem(item);
    state.editingId = item.id;
    void triggerHaptic(state.settings.hapticsEnabled);
    showToast('Saved to local history');
    render();
  });

  // Open Export modal
  document.getElementById('open-export-btn')?.addEventListener('click', () => {
    const validation = buildQrPayload(state.form);
    if (!validation.valid) {
      showToast(validation.error ?? 'Enter valid QR content first');
      return;
    }
    state.exportFilename = sanitizeFilename(validation.title);
    state.exportModalOpen = true;
    render();
  });

  // Export modal events
  document.getElementById('close-export-btn')?.addEventListener('click', () => {
    state.exportModalOpen = false;
    render();
  });
  document.getElementById('export-filename')?.addEventListener('input', (e) => {
    state.exportFilename = (e.target as HTMLInputElement).value;
  });
  document.querySelectorAll<HTMLElement>('[data-export-format]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.exportFormat = btn.dataset.exportFormat as ExportFormat;
      render();
    });
  });
  document.querySelectorAll<HTMLElement>('[data-export-size]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.exportSize = Number(btn.dataset.exportSize) as ExportResolution;
      render();
    });
  });

  const performExport = async (mode: 'save' | 'share') => {
    const validation = buildQrPayload(state.form);
    if (!validation.valid) return;
    state.exportBusy = true;
    render();

    try {
      const baseName = sanitizeFilename(state.exportFilename || validation.title);
      let blob: Blob;
      let ext: string;
      if (state.exportFormat === 'svg') {
        const svg = renderQrSvg(validation.payload, state.style, state.exportSize);
        blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        ext = 'svg';
      } else {
        blob = await exportQrPngBlob(validation.payload, state.style, state.exportSize);
        ext = 'png';
      }

      const filename = `${baseName}.${ext}`;
      if (mode === 'save') {
        await saveExportFile(blob, filename);
        showToast(`Saved ${filename}`);
      } else {
        await shareExportFile(blob, filename, validation.title);
      }
      void triggerHaptic(state.settings.hapticsEnabled);
      state.exportModalOpen = false;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed');
    } finally {
      state.exportBusy = false;
      render();
    }
  };

  document.getElementById('do-save-export')?.addEventListener('click', () => void performExport('save'));
  document.getElementById('do-share-export')?.addEventListener('click', () => void performExport('share'));

  // Scanner events
  document.getElementById('start-camera-btn')?.addEventListener('click', () => void startCamera());
  document.getElementById('stop-camera-btn')?.addEventListener('click', () => {
    stopCamera();
    render();
  });
  document.getElementById('toggle-torch-btn')?.addEventListener('click', () => void toggleTorch());
  document.getElementById('scan-image-input')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const decoded = await scanImageFile(file);
      if (decoded) {
        handleDecodedQr(decoded);
      } else {
        showToast('No QR code found in the selected image');
      }
    } catch {
      showToast('Could not read image file');
    }
  });

  // Scan result modal
  document.getElementById('close-scan-result')?.addEventListener('click', () => {
    state.scanResult = null;
    render();
  });
  document.getElementById('copy-scan-result')?.addEventListener('click', async () => {
    if (!state.scanResult) return;
    await navigator.clipboard.writeText(state.scanResult.raw);
    showToast('Copied to clipboard');
  });
  document.getElementById('share-scan-result')?.addEventListener('click', async () => {
    if (!state.scanResult) return;
    await shareTextPayload(state.scanResult.title, state.scanResult.raw);
  });

  // History events
  document.getElementById('history-search')?.addEventListener('input', (e) => {
    state.searchQuery = (e.target as HTMLInputElement).value;
    render();
    const input = document.getElementById('history-search') as HTMLInputElement | null;
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });
  document.querySelectorAll<HTMLElement>('[data-history-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.historyFilter = btn.dataset.historyFilter as HistoryFilter;
      render();
    });
  });
  document.querySelectorAll<HTMLElement>('[data-fav-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.history = toggleFavoriteItem(btn.dataset.favId!);
      render();
    });
  });
  document.querySelectorAll<HTMLElement>('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.history = deleteHistoryItem(btn.dataset.deleteId!);
      showToast('Deleted from history');
      render();
    });
  });
  document.querySelectorAll<HTMLElement>('[data-edit-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.history.find((h) => h.id === btn.dataset.editId);
      if (item) openHistoryItemInEditor(item);
    });
  });
  document.querySelectorAll<HTMLElement>('[data-share-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const item = state.history.find((h) => h.id === btn.dataset.shareId);
      if (!item) return;
      const blob = await exportQrPngBlob(item.payload, item.style, 1024);
      await shareExportFile(blob, `${sanitizeFilename(item.title)}.png`, item.title);
    });
  });

  // Settings events
  document.getElementById('setting-theme')?.addEventListener('change', (e) => {
    state.settings.theme = (e.target as HTMLInputElement).checked ? 'dark' : 'light';
    saveSettings(state.settings);
    applyTheme();
    render();
  });
  document.getElementById('setting-haptics')?.addEventListener('change', (e) => {
    state.settings.hapticsEnabled = (e.target as HTMLInputElement).checked;
    saveSettings(state.settings);
  });
  document.getElementById('setting-format')?.addEventListener('change', (e) => {
    state.settings.defaultExportFormat = (e.target as HTMLSelectElement).value as ExportFormat;
    state.exportFormat = state.settings.defaultExportFormat;
    saveSettings(state.settings);
  });
  document.getElementById('setting-size')?.addEventListener('change', (e) => {
    state.settings.defaultExportSize = Number((e.target as HTMLSelectElement).value) as ExportResolution;
    state.exportSize = state.settings.defaultExportSize;
    saveSettings(state.settings);
  });
  document.getElementById('clear-history-btn')?.addEventListener('click', () => {
    state.history = clearAllHistory();
    showToast('History cleared');
    render();
  });
  document.querySelectorAll<HTMLElement>('[data-legal-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.legalModalTab = btn.dataset.legalTab as LegalTab;
      render();
    });
  });
  document.getElementById('close-legal-modal')?.addEventListener('click', () => {
    state.legalModalTab = null;
    render();
  });
}

function openHistoryItemInEditor(item: HistoryItem): void {
  if (item.formData) {
    state.form = structuredClone(item.formData);
  } else {
    state.form = {
      ...structuredClone(DEFAULT_FORM_DATA),
      category: 'text',
      text: item.payload,
    };
  }
  state.style = structuredClone(item.style);
  state.editingId = item.id;
  navigate('generate');
}

// Initialize theme, native Android bridge, and render
applyTheme();
void initNativePlatform(state.settings.theme === 'dark', () => {
  if (state.legalModalTab) {
    state.legalModalTab = null;
    render();
    return true;
  }
  if (state.exportModalOpen) {
    state.exportModalOpen = false;
    render();
    return true;
  }
  if (state.scanResult) {
    state.scanResult = null;
    render();
    return true;
  }
  if (state.route !== 'home') {
    navigate('home');
    return true;
  }
  return false;
});
render();
