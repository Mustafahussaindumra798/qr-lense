import { describe, expect, it } from 'vitest';
import { buildQrPayload, normalizeUrl, parseScannedPayload, sanitizeFilename } from '../src/core/qrPayload';
import { DEFAULT_FORM_DATA, type QrFormData } from '../src/types/qr';

function makeForm(overrides: Partial<QrFormData>): QrFormData {
  return { ...structuredClone(DEFAULT_FORM_DATA), ...overrides };
}

describe('qrPayload', () => {
  it('normalizes URLs without protocol', () => {
    expect(normalizeUrl('cloudexify.site')).toBe('https://cloudexify.site');
    expect(normalizeUrl('https://cloudexify.site')).toBe('https://cloudexify.site');
  });

  it('validates website URLs and rejects invalid domains', () => {
    const ok = buildQrPayload(makeForm({ category: 'url', url: 'cloudexify.site' }));
    expect(ok.valid).toBe(true);
    expect(ok.payload).toBe('https://cloudexify.site/');

    const bad = buildQrPayload(makeForm({ category: 'url', url: 'notadomain' }));
    expect(bad.valid).toBe(false);
    expect(bad.error).toBeTruthy();
  });

  it('builds valid Wi-Fi payloads with escaping', () => {
    const res = buildQrPayload(
      makeForm({
        category: 'wifi',
        wifi: { ssid: 'Office;Guest', password: 'pass:123', encryption: 'WPA', hidden: true },
      })
    );
    expect(res.valid).toBe(true);
    expect(res.payload).toBe('WIFI:T:WPA;S:Office\\;Guest;P:pass\\:123;H:true;;');
  });

  it('builds vCard 3.0 contact payloads', () => {
    const res = buildQrPayload(
      makeForm({
        category: 'contact',
        contact: {
          fullName: 'Alex Rivera',
          organization: 'Cloudexify',
          phone: '+15550109988',
          email: 'hello@cloudexify.site',
          website: 'cloudexify.site',
        },
      })
    );
    expect(res.valid).toBe(true);
    expect(res.payload).toContain('BEGIN:VCARD');
    expect(res.payload).toContain('FN:Alex Rivera');
    expect(res.payload).toContain('ORG:Cloudexify');
    expect(res.payload).toContain('END:VCARD');
  });

  it('validates email, phone, sms, and location payloads', () => {
    expect(buildQrPayload(makeForm({ category: 'phone', phone: '+1 555 010 9988' })).payload).toBe('tel:+15550109988');
    expect(
      buildQrPayload(makeForm({ category: 'sms', sms: { phone: '+1555010', message: 'Hi' } })).payload
    ).toBe('smsto:+1555010:Hi');
    expect(
      buildQrPayload(makeForm({ category: 'email', email: { to: 'hello@cloudexify.site', subject: 'Hi', body: '' } })).valid
    ).toBe(true);
    expect(
      buildQrPayload(makeForm({ category: 'location', location: { latitude: '37.7749', longitude: '-122.4194' } })).payload
    ).toBe('geo:37.774900,-122.419400');
    expect(
      buildQrPayload(makeForm({ category: 'location', location: { latitude: '120', longitude: '0' } })).valid
    ).toBe(false);
  });

  it('parses scanned payloads accurately', () => {
    const url = parseScannedPayload('https://cloudexify.site/support');
    expect(url.category).toBe('url');
    expect(url.title).toBe('cloudexify.site');

    const wifi = parseScannedPayload('WIFI:T:WPA;S:CloudNet;P:secret;;');
    expect(wifi.category).toBe('wifi');
    expect(wifi.title).toBe('CloudNet');
  });

  it('sanitizes export filenames safely', () => {
    expect(sanitizeFilename('My QR / Code! @2026')).toBe('my-qr-code-2026');
    expect(sanitizeFilename('   ')).toBe('qr-studio-code');
  });
});
