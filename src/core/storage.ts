import {
  DEFAULT_QR_STYLE,
  DEFAULT_SETTINGS,
  type AppSettings,
  type HistoryItem,
} from '../types/qr';

const HISTORY_KEY = 'qr_studio_history_v1';
const SETTINGS_KEY = 'qr_studio_settings_v1';
const ONBOARDED_KEY = 'qr_studio_onboarded_v1';
const MAX_HISTORY_ITEMS = 100;

export function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      style: { ...DEFAULT_QR_STYLE, ...(item.style ?? {}) },
    }));
  } catch {
    return [];
  }
}

export function saveHistory(items: HistoryItem[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function addHistoryItem(item: HistoryItem): HistoryItem[] {
  const existing = loadHistory().filter((x) => x.id !== item.id);
  const updated = [item, ...existing].slice(0, MAX_HISTORY_ITEMS);
  saveHistory(updated);
  return updated;
}

export function toggleFavoriteItem(id: string): HistoryItem[] {
  const updated = loadHistory().map((item) =>
    item.id === id ? { ...item, isFavorite: !item.isFavorite, updatedAt: Date.now() } : item
  );
  saveHistory(updated);
  return updated;
}

export function deleteHistoryItem(id: string): HistoryItem[] {
  const updated = loadHistory().filter((item) => item.id !== id);
  saveHistory(updated);
  return updated;
}

export function clearAllHistory(): HistoryItem[] {
  saveHistory([]);
  return [];
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function isOnboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARDED_KEY) === '1';
  } catch {
    return true;
  }
}

export function markOnboarded(): void {
  try {
    localStorage.setItem(ONBOARDED_KEY, '1');
  } catch {
    // Ignore
  }
}
