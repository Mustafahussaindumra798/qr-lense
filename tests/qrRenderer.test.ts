import { describe, expect, it } from 'vitest';
import { createQrMatrix, getEffectiveErrorCorrection, renderQrSvg } from '../src/core/qrRenderer';
import { DEFAULT_QR_STYLE, type QrStyleConfig } from '../src/types/qr';

describe('qrRenderer', () => {
  it('automatically upgrades error correction to H when logo is embedded', () => {
    const style: QrStyleConfig = {
      ...DEFAULT_QR_STYLE,
      errorCorrection: 'L',
      logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    };
    expect(getEffectiveErrorCorrection(style)).toBe('H');
    expect(getEffectiveErrorCorrection(DEFAULT_QR_STYLE)).toBe('M');
  });

  it('creates a valid square QR module matrix', () => {
    const matrix = createQrMatrix('https://cloudexify.site', DEFAULT_QR_STYLE);
    expect(matrix.size).toBeGreaterThanOrEqual(21);
    expect(matrix.modules.length).toBe(matrix.size);
    expect(matrix.modules[0]?.length).toBe(matrix.size);
  });

  it('renders crisp SVG with gradient, dots, transparent bg, and logo cutout', () => {
    const svg = renderQrSvg(
      'https://cloudexify.site',
      {
        ...DEFAULT_QR_STYLE,
        useGradient: true,
        transparentBg: true,
        moduleStyle: 'dots',
        logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      },
      1024
    );
    expect(svg).toContain('<svg');
    expect(svg).toContain('width="1024"');
    expect(svg).toContain('linearGradient');
    expect(svg).toContain('<circle');
    expect(svg).toContain('<image');
    expect(svg).not.toContain('<rect width="1024" height="1024"');
  });
});
