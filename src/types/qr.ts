export type QrCategory =
  | 'url'
  | 'wifi'
  | 'contact'
  | 'text'
  | 'phone'
  | 'sms'
  | 'email'
  | 'location'
  | 'social';

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';
export type ModuleStyle = 'square' | 'rounded' | 'dots';
export type EyeStyle = 'square' | 'rounded';
export type ExportFormat = 'png' | 'svg';
export type ExportResolution = 512 | 1024 | 2048 | 4096;

export interface QrStyleConfig {
  fgColor: string;
  fgColorEnd: string;
  useGradient: boolean;
  gradientAngle: number;
  bgColor: string;
  transparentBg: boolean;
  moduleStyle: ModuleStyle;
  eyeStyle: EyeStyle;
  errorCorrection: ErrorCorrectionLevel;
  logoDataUrl: string | null;
  logoSizeRatio: number; // 0.14 to 0.26
  margin: number; // quiet zone modules
}

export interface WifiInput {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}

export interface ContactInput {
  fullName: string;
  organization: string;
  phone: string;
  email: string;
  website: string;
}

export interface SmsInput {
  phone: string;
  message: string;
}

export interface EmailInput {
  to: string;
  subject: string;
  body: string;
}

export interface LocationInput {
  latitude: string;
  longitude: string;
}

export interface QrFormData {
  category: QrCategory;
  url: string;
  text: string;
  phone: string;
  socialUrl: string;
  wifi: WifiInput;
  contact: ContactInput;
  sms: SmsInput;
  email: EmailInput;
  location: LocationInput;
}

export interface QrValidationResult {
  valid: boolean;
  payload: string;
  title: string;
  error?: string;
}

export interface HistoryItem {
  id: string;
  title: string;
  subtitle: string;
  category: QrCategory;
  payload: string;
  style: QrStyleConfig;
  formData?: QrFormData;
  source: 'generated' | 'scanned';
  isFavorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  defaultExportFormat: ExportFormat;
  defaultExportSize: ExportResolution;
  defaultErrorCorrection: ErrorCorrectionLevel;
  hapticsEnabled: boolean;
}

export interface ContrastCheckResult {
  ratio: number;
  isReadable: boolean;
  level: 'good' | 'fair' | 'poor';
  message: string;
}

export const DEFAULT_QR_STYLE: QrStyleConfig = {
  fgColor: '#004AC6',
  fgColorEnd: '#00569C',
  useGradient: false,
  gradientAngle: 135,
  bgColor: '#FFFFFF',
  transparentBg: false,
  moduleStyle: 'rounded',
  eyeStyle: 'rounded',
  errorCorrection: 'M',
  logoDataUrl: null,
  logoSizeRatio: 0.2,
  margin: 2,
};

export const DEFAULT_FORM_DATA: QrFormData = {
  category: 'url',
  url: 'https://cloudexify.site',
  text: '',
  phone: '',
  socialUrl: '',
  wifi: {
    ssid: '',
    password: '',
    encryption: 'WPA',
    hidden: false,
  },
  contact: {
    fullName: '',
    organization: '',
    phone: '',
    email: '',
    website: '',
  },
  sms: {
    phone: '',
    message: '',
  },
  email: {
    to: '',
    subject: '',
    body: '',
  },
  location: {
    latitude: '',
    longitude: '',
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  defaultExportFormat: 'png',
  defaultExportSize: 1024,
  defaultErrorCorrection: 'M',
  hapticsEnabled: true,
};
