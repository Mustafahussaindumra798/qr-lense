import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function initNativePlatform(
  isDark: boolean,
  onBackButton: () => boolean
): Promise<void> {
  if (!isNativeAndroid()) return;

  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: isDark ? '#0F172A' : '#F8F9FF' });
  } catch {
    // Ignore status bar errors on unsupported devices
  }

  try {
    await SplashScreen.hide();
  } catch {
    // Ignore
  }

  App.addListener('backButton', ({ canGoBack }) => {
    const handled = onBackButton();
    if (!handled) {
      if (canGoBack) {
        window.history.back();
      } else {
        App.exitApp();
      }
    }
  });
}

export async function updateNativeStatusBar(isDark: boolean): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: isDark ? '#0F172A' : '#F8F9FF' });
  } catch {
    // Ignore
  }
}

export async function triggerHaptic(enabled: boolean): Promise<void> {
  if (!enabled || !isNativeAndroid()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Ignore
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result ?? '');
      const base64 = result.split(',')[1] ?? '';
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to encode file data'));
    reader.readAsDataURL(blob);
  });
}

export async function saveExportFile(
  blob: Blob,
  filename: string
): Promise<{ savedPath: string }> {
  if (isNativeAndroid()) {
    const base64Data = await blobToBase64(blob);
    const res = await Filesystem.writeFile({
      path: `QRStudio/${filename}`,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });
    return { savedPath: res.uri };
  }

  // Web / Desktop fallback
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { savedPath: filename };
}

export async function shareExportFile(
  blob: Blob,
  filename: string,
  title: string
): Promise<void> {
  if (isNativeAndroid()) {
    const base64Data = await blobToBase64(blob);
    const cached = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title,
      text: `${title} — Created with QR Studio by Cloudexify`,
      url: cached.uri,
      dialogTitle: 'Share QR Code',
    });
    return;
  }

  const file = new File([blob], filename, { type: blob.type });
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({
      title,
      files: [file],
    });
    return;
  }

  await saveExportFile(blob, filename);
}

export async function shareTextPayload(title: string, text: string): Promise<void> {
  if (isNativeAndroid()) {
    await Share.share({ title, text, dialogTitle: 'Share QR Content' });
    return;
  }
  if (navigator.share) {
    await navigator.share({ title, text });
    return;
  }
  await navigator.clipboard.writeText(text);
}
