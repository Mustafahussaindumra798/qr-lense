import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'site.cloudexify.qrstudio',
  appName: 'QR Studio',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#F8F9FF',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#004AC6',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'LIGHT',
      backgroundColor: '#F8F9FF',
    },
  },
};

export default config;
