import { describe, expect, it } from 'vitest';
import { computeContrastRatio, validateQrContrast } from '../src/core/contrast';

describe('contrast validation', () => {
  it('computes 21:1 for pure black on pure white', () => {
    expect(computeContrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
  });

  it('flags low contrast foreground/background pairs', () => {
    const res = validateQrContrast('#cbd5e1', '#ffffff', false);
    expect(res.level).toBe('poor');
    expect(res.isReadable).toBe(false);
  });

  it('passes high contrast Cloudexify primary blue on white', () => {
    const res = validateQrContrast('#004AC6', '#FFFFFF', false);
    expect(res.level).toBe('good');
    expect(res.isReadable).toBe(true);
    expect(res.ratio).toBeGreaterThanOrEqual(4.5);
  });

  it('checks gradient end color contrast as well', () => {
    const res = validateQrContrast('#004AC6', '#FFFFFF', false, '#f1f5f9', true);
    expect(res.level).toBe('poor');
    expect(res.isReadable).toBe(false);
  });
});
