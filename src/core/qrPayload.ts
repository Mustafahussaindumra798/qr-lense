import type { QrCategory, QrFormData, QrValidationResult } from '../types/qr';

function escapeWifiValue(val: string): string {
  return val.replace(/([\\;,:"])/g, '\\$1');
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function buildQrPayload(form: QrFormData): QrValidationResult {
  switch (form.category) {
    case 'url': {
      const normalized = normalizeUrl(form.url);
      if (!normalized) {
        return { valid: false, payload: '', title: 'Website URL', error: 'Please enter a website URL.' };
      }
      try {
        const parsed = new URL(normalized);
        if (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
          return { valid: false, payload: '', title: 'Website URL', error: 'Please enter a valid domain name (e.g. https://cloudexify.site).' };
        }
        return { valid: true, payload: parsed.toString(), title: parsed.hostname };
      } catch {
        return { valid: false, payload: '', title: 'Website URL', error: 'Invalid URL format.' };
      }
    }

    case 'social': {
      const normalized = normalizeUrl(form.socialUrl);
      if (!normalized) {
        return { valid: false, payload: '', title: 'Social Profile', error: 'Please enter a social profile URL.' };
      }
      try {
        const parsed = new URL(normalized);
        return { valid: true, payload: parsed.toString(), title: parsed.hostname };
      } catch {
        return { valid: false, payload: '', title: 'Social Profile', error: 'Invalid profile URL format.' };
      }
    }

    case 'text': {
      const trimmed = form.text.trim();
      if (!trimmed) {
        return { valid: false, payload: '', title: 'Plain Text', error: 'Please enter text to encode.' };
      }
      if (trimmed.length > 2500) {
        return { valid: false, payload: '', title: 'Plain Text', error: 'Text exceeds maximum QR capacity (2,500 characters).' };
      }
      return {
        valid: true,
        payload: trimmed,
        title: trimmed.length > 32 ? `${trimmed.slice(0, 32)}…` : trimmed,
      };
    }

    case 'wifi': {
      const ssid = form.wifi.ssid.trim();
      if (!ssid) {
        return { valid: false, payload: '', title: 'Wi-Fi Network', error: 'Please enter a Wi-Fi network name (SSID).' };
      }
      if (form.wifi.encryption !== 'nopass' && !form.wifi.password) {
        return { valid: false, payload: '', title: 'Wi-Fi Network', error: 'Please enter the Wi-Fi password or choose No Password.' };
      }
      const enc = form.wifi.encryption;
      const passPart = enc === 'nopass' ? '' : `P:${escapeWifiValue(form.wifi.password)};`;
      const hiddenPart = form.wifi.hidden ? 'H:true;' : 'H:false;';
      const payload = `WIFI:T:${enc};S:${escapeWifiValue(ssid)};${passPart}${hiddenPart};`;
      return { valid: true, payload, title: `Wi-Fi: ${ssid}` };
    }

    case 'contact': {
      const name = form.contact.fullName.trim();
      if (!name) {
        return { valid: false, payload: '', title: 'Contact Card', error: 'Please enter a full name.' };
      }
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${name}`];
      if (form.contact.organization.trim()) {
        lines.push(`ORG:${form.contact.organization.trim()}`);
      }
      if (form.contact.phone.trim()) {
        lines.push(`TEL;TYPE=CELL:${form.contact.phone.trim()}`);
      }
      if (form.contact.email.trim()) {
        lines.push(`EMAIL:${form.contact.email.trim()}`);
      }
      if (form.contact.website.trim()) {
        lines.push(`URL:${normalizeUrl(form.contact.website)}`);
      }
      lines.push('END:VCARD');
      return { valid: true, payload: lines.join('\n'), title: name };
    }

    case 'phone': {
      const cleaned = form.phone.trim();
      if (!cleaned || !/^[+0-9()\-\s]{5,24}$/.test(cleaned)) {
        return { valid: false, payload: '', title: 'Phone Number', error: 'Please enter a valid phone number.' };
      }
      const dialable = cleaned.replace(/[\s()-]/g, '');
      return { valid: true, payload: `tel:${dialable}`, title: cleaned };
    }

    case 'sms': {
      const phone = form.sms.phone.trim();
      if (!phone || !/^[+0-9()\-\s]{5,24}$/.test(phone)) {
        return { valid: false, payload: '', title: 'SMS Message', error: 'Please enter a valid recipient phone number.' };
      }
      const dialable = phone.replace(/[\s()-]/g, '');
      const msg = form.sms.message.trim();
      const payload = msg ? `smsto:${dialable}:${msg}` : `smsto:${dialable}`;
      return { valid: true, payload, title: `SMS: ${phone}` };
    }

    case 'email': {
      const to = form.email.to.trim();
      if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return { valid: false, payload: '', title: 'Email', error: 'Please enter a valid email address.' };
      }
      const params = new URLSearchParams();
      if (form.email.subject.trim()) params.set('subject', form.email.subject.trim());
      if (form.email.body.trim()) params.set('body', form.email.body.trim());
      const query = params.toString();
      const payload = query ? `mailto:${to}?${query}` : `mailto:${to}`;
      return { valid: true, payload, title: to };
    }

    case 'location': {
      const lat = Number(form.location.latitude.trim());
      const lng = Number(form.location.longitude.trim());
      if (
        form.location.latitude.trim() === '' ||
        form.location.longitude.trim() === '' ||
        Number.isNaN(lat) ||
        Number.isNaN(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return {
          valid: false,
          payload: '',
          title: 'Location',
          error: 'Enter valid coordinates (Latitude -90 to 90, Longitude -180 to 180).',
        };
      }
      return {
        valid: true,
        payload: `geo:${lat.toFixed(6)},${lng.toFixed(6)}`,
        title: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      };
    }
  }
}

export interface ParsedScanResult {
  category: QrCategory;
  title: string;
  subtitle: string;
  raw: string;
  actionUrl?: string;
  actionLabel?: string;
  details: Array<{ label: string; value: string }>;
}

export function parseScannedPayload(raw: string): ParsedScanResult {
  const trimmed = raw.trim();

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      return {
        category: 'url',
        title: u.hostname,
        subtitle: trimmed,
        raw: trimmed,
        actionUrl: u.toString(),
        actionLabel: 'Open Link',
        details: [
          { label: 'Domain', value: u.hostname },
          { label: 'URL', value: trimmed },
        ],
      };
    } catch {
      // fall through
    }
  }

  if (trimmed.startsWith('WIFI:')) {
    const ssidMatch = /S:([^;]*)/.exec(trimmed);
    const typeMatch = /T:([^;]*)/.exec(trimmed);
    const passMatch = /P:([^;]*)/.exec(trimmed);
    const ssid = ssidMatch?.[1]?.replace(/\\([\\;,:"])/g, '$1') || 'Wi-Fi Network';
    const security = typeMatch?.[1] || 'WPA';
    const password = passMatch?.[1]?.replace(/\\([\\;,:"])/g, '$1') || '';
    return {
      category: 'wifi',
      title: ssid,
      subtitle: `Security: ${security}`,
      raw: trimmed,
      details: [
        { label: 'Network (SSID)', value: ssid },
        { label: 'Security', value: security },
        ...(password ? [{ label: 'Password', value: password }] : []),
      ],
    };
  }

  if (trimmed.startsWith('BEGIN:VCARD')) {
    const fnMatch = /^FN:(.*)$/m.exec(trimmed);
    const telMatch = /^TEL[^:]*:(.*)$/m.exec(trimmed);
    const emailMatch = /^EMAIL[^:]*:(.*)$/m.exec(trimmed);
    const orgMatch = /^ORG:(.*)$/m.exec(trimmed);
    const name = fnMatch?.[1]?.trim() || 'Contact Card';
    const details: Array<{ label: string; value: string }> = [{ label: 'Name', value: name }];
    if (orgMatch?.[1]) details.push({ label: 'Organization', value: orgMatch[1].trim() });
    if (telMatch?.[1]) details.push({ label: 'Phone', value: telMatch[1].trim() });
    if (emailMatch?.[1]) details.push({ label: 'Email', value: emailMatch[1].trim() });
    return {
      category: 'contact',
      title: name,
      subtitle: orgMatch?.[1]?.trim() || telMatch?.[1]?.trim() || 'vCard Contact',
      raw: trimmed,
      details,
    };
  }

  if (trimmed.startsWith('mailto:')) {
    const addr = trimmed.slice(7).split('?')[0] || trimmed;
    return {
      category: 'email',
      title: addr,
      subtitle: 'Email Address',
      raw: trimmed,
      actionUrl: trimmed,
      actionLabel: 'Send Email',
      details: [{ label: 'Email', value: addr }],
    };
  }

  if (trimmed.startsWith('tel:')) {
    const num = trimmed.slice(4);
    return {
      category: 'phone',
      title: num,
      subtitle: 'Phone Number',
      raw: trimmed,
      actionUrl: trimmed,
      actionLabel: 'Call Number',
      details: [{ label: 'Phone', value: num }],
    };
  }

  if (trimmed.toLowerCase().startsWith('smsto:') || trimmed.toLowerCase().startsWith('sms:')) {
    const body = trimmed.replace(/^smsto?:/i, '');
    const [num, msg] = body.split(':');
    return {
      category: 'sms',
      title: num || 'SMS',
      subtitle: msg || 'Text Message',
      raw: trimmed,
      details: [
        { label: 'Phone', value: num || '' },
        ...(msg ? [{ label: 'Message', value: msg }] : []),
      ],
    };
  }

  if (trimmed.startsWith('geo:')) {
    const coords = trimmed.slice(4).split('?')[0] || '';
    return {
      category: 'location',
      title: coords || 'Location',
      subtitle: 'Geographic Coordinates',
      raw: trimmed,
      actionUrl: `https://maps.google.com/?q=${encodeURIComponent(coords)}`,
      actionLabel: 'Open in Maps',
      details: [{ label: 'Coordinates', value: coords }],
    };
  }

  return {
    category: 'text',
    title: trimmed.length > 36 ? `${trimmed.slice(0, 36)}…` : trimmed,
    subtitle: 'Plain Text',
    raw: trimmed,
    details: [{ label: 'Content', value: trimmed }],
  };
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'qr-studio-code';
}
