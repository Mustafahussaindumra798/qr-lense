import QRCode from 'qrcode';
import type { ErrorCorrectionLevel, ExportResolution, QrStyleConfig } from '../types/qr';

export function getEffectiveErrorCorrection(style: QrStyleConfig): ErrorCorrectionLevel {
  if (style.logoDataUrl) {
    return 'H';
  }
  return style.errorCorrection;
}

export interface QrMatrixData {
  size: number;
  modules: boolean[][];
}

export function createQrMatrix(payload: string, style: QrStyleConfig): QrMatrixData {
  const ecLevel = getEffectiveErrorCorrection(style);
  const qr = QRCode.create(payload, { errorCorrectionLevel: ecLevel });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const modules: boolean[][] = [];

  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(Boolean(data[r * size + c]));
    }
    modules.push(row);
  }

  return { size, modules };
}

function isInFinderPattern(r: number, c: number, size: number): boolean {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= size - 7;
  const inBottomLeft = r >= size - 7 && c < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function isInsideLogoCutout(
  r: number,
  c: number,
  size: number,
  logoSizeRatio: number
): boolean {
  const logoModules = Math.ceil(size * logoSizeRatio) + 2;
  const half = logoModules / 2;
  const center = size / 2;
  return (
    r >= center - half &&
    r <= center + half &&
    c >= center - half &&
    c <= center + half
  );
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderQrSvg(
  payload: string,
  style: QrStyleConfig,
  pixelSize = 512
): string {
  const matrix = createQrMatrix(payload, style);
  const margin = Math.max(0, Math.min(8, style.margin));
  const totalModules = matrix.size + margin * 2;
  const cell = pixelSize / totalModules;

  const angleRad = ((style.gradientAngle ?? 135) * Math.PI) / 180;
  const x1 = 50 - Math.cos(angleRad) * 50;
  const y1 = 50 - Math.sin(angleRad) * 50;
  const x2 = 50 + Math.cos(angleRad) * 50;
  const y2 = 50 + Math.sin(angleRad) * 50;

  const fillRef = style.useGradient ? 'url(#qrStudioGrad)' : style.fgColor;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pixelSize} ${pixelSize}" width="${pixelSize}" height="${pixelSize}" shape-rendering="geometricPrecision">`
  );

  if (style.useGradient) {
    parts.push(
      `<defs><linearGradient id="qrStudioGrad" x1="${x1.toFixed(1)}%" y1="${y1.toFixed(1)}%" x2="${x2.toFixed(1)}%" y2="${y2.toFixed(1)}%"><stop offset="0%" stop-color="${escapeXml(style.fgColor)}"/><stop offset="100%" stop-color="${escapeXml(style.fgColorEnd)}"/></linearGradient></defs>`
    );
  }

  if (!style.transparentBg) {
    parts.push(`<rect width="${pixelSize}" height="${pixelSize}" fill="${escapeXml(style.bgColor)}"/>`);
  }

  // Render data modules (skip finder patterns & logo cutout)
  const modGroup: string[] = [];
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.modules[r]?.[c]) continue;
      if (isInFinderPattern(r, c, matrix.size)) continue;
      if (style.logoDataUrl && isInsideLogoCutout(r, c, matrix.size, style.logoSizeRatio)) {
        continue;
      }

      const x = (c + margin) * cell;
      const y = (r + margin) * cell;

      if (style.moduleStyle === 'dots') {
        const cx = x + cell / 2;
        const cy = y + cell / 2;
        const radius = cell * 0.42;
        modGroup.push(
          `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${radius.toFixed(2)}"/>`
        );
      } else if (style.moduleStyle === 'rounded') {
        const rx = cell * 0.28;
        modGroup.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(cell * 0.94).toFixed(2)}" height="${(cell * 0.94).toFixed(2)}" rx="${rx.toFixed(2)}"/>`
        );
      } else {
        modGroup.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(cell + 0.3).toFixed(2)}" height="${(cell + 0.3).toFixed(2)}"/>`
        );
      }
    }
  }
  parts.push(`<g fill="${fillRef}">${modGroup.join('')}</g>`);

  // Render the 3 finder eyes cleanly
  const finderCoords: Array<[number, number]> = [
    [0, 0],
    [0, matrix.size - 7],
    [matrix.size - 7, 0],
  ];

  for (const [fr, fc] of finderCoords) {
    const fx = (fc + margin) * cell;
    const fy = (fr + margin) * cell;
    const outerSize = 7 * cell;
    const strokeW = cell;
    const outerRx = style.eyeStyle === 'rounded' ? cell * 1.6 : 0;
    const innerRx = style.eyeStyle === 'rounded' ? cell * 0.7 : 0;

    parts.push(
      `<rect x="${(fx + strokeW / 2).toFixed(2)}" y="${(fy + strokeW / 2).toFixed(2)}" width="${(outerSize - strokeW).toFixed(2)}" height="${(outerSize - strokeW).toFixed(2)}" rx="${outerRx.toFixed(2)}" fill="none" stroke="${fillRef}" stroke-width="${strokeW.toFixed(2)}"/>`
    );
    parts.push(
      `<rect x="${(fx + 2 * cell).toFixed(2)}" y="${(fy + 2 * cell).toFixed(2)}" width="${(3 * cell).toFixed(2)}" height="${(3 * cell).toFixed(2)}" rx="${innerRx.toFixed(2)}" fill="${fillRef}"/>`
    );
  }

  // Embedded center logo
  if (style.logoDataUrl) {
    const qrContentSize = matrix.size * cell;
    const logoSize = qrContentSize * style.logoSizeRatio;
    const pad = cell * 0.8;
    const boxSize = logoSize + pad * 2;
    const boxX = (pixelSize - boxSize) / 2;
    const boxY = (pixelSize - boxSize) / 2;
    const imgX = (pixelSize - logoSize) / 2;
    const imgY = (pixelSize - logoSize) / 2;
    const padFill = style.transparentBg ? '#FFFFFF' : style.bgColor;

    parts.push(
      `<rect x="${boxX.toFixed(2)}" y="${boxY.toFixed(2)}" width="${boxSize.toFixed(2)}" height="${boxSize.toFixed(2)}" rx="${(boxSize * 0.22).toFixed(2)}" fill="${escapeXml(padFill)}"/>`
    );
    parts.push(
      `<image href="${escapeXml(style.logoDataUrl)}" x="${imgX.toFixed(2)}" y="${imgY.toFixed(2)}" width="${logoSize.toFixed(2)}" height="${logoSize.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/>`
    );
  }

  parts.push('</svg>');
  return parts.join('');
}

export async function renderQrToCanvas(
  canvas: HTMLCanvasElement,
  payload: string,
  style: QrStyleConfig,
  resolution: ExportResolution | number = 1024
): Promise<void> {
  const svgString = renderQrSvg(payload, style, resolution);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to render QR SVG to image'));
      image.src = url;
    });

    canvas.width = resolution;
    canvas.height = resolution;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.clearRect(0, 0, resolution, resolution);
    ctx.drawImage(img, 0, 0, resolution, resolution);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportQrPngBlob(
  payload: string,
  style: QrStyleConfig,
  resolution: ExportResolution = 1024
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await renderQrToCanvas(canvas, payload, style, resolution);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode PNG blob'));
      },
      'image/png',
      1.0
    );
  });
}
