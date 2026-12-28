import type { ContrastCheckResult } from '../types/qr';

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0]! + clean[0]!, 16),
      parseInt(clean[1]! + clean[1]!, 16),
      parseInt(clean[2]! + clean[2]!, 16),
    ];
  }
  return null;
}

function relativeLuminance(r: number, g: number, b: number): number {
  const transform = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * transform(r) + 0.7152 * transform(g) + 0.0722 * transform(b);
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const rgbA = parseHexRgb(hexA);
  const rgbB = parseHexRgb(hexB);
  if (!rgbA || !rgbB) return 1;
  const lumA = relativeLuminance(...rgbA);
  const lumB = relativeLuminance(...rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function validateQrContrast(
  fgColor: string,
  bgColor: string,
  transparentBg: boolean,
  fgColorEnd?: string,
  useGradient?: boolean
): ContrastCheckResult {
  if (transparentBg) {
    return {
      ratio: 7,
      isReadable: true,
      level: 'good',
      message: 'Transparent background selected. Ensure the surface underneath has strong contrast.',
    };
  }

  const primaryRatio = computeContrastRatio(fgColor, bgColor);
  const endRatio = useGradient && fgColorEnd ? computeContrastRatio(fgColorEnd, bgColor) : primaryRatio;
  const ratio = Math.min(primaryRatio, endRatio);
  const rounded = Math.round(ratio * 10) / 10;

  if (ratio >= 4.5) {
    return {
      ratio: rounded,
      isReadable: true,
      level: 'good',
      message: `High contrast (${rounded}:1) — Reliable scanning`,
    };
  }

  if (ratio >= 3.0) {
    return {
      ratio: rounded,
      isReadable: true,
      level: 'fair',
      message: `Moderate contrast (${rounded}:1) — Consider darker foreground or lighter background`,
    };
  }

  return {
    ratio: rounded,
    isReadable: false,
    level: 'poor',
    message: `Low contrast (${rounded}:1) — QR code may fail to scan on some cameras`,
  };
}
