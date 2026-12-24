import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kifkif.app',
  appName: 'KifKif',
  webDir: 'dist',
  plugins: {
    // Requêtes HTTP natives : pas de CORS vers le backend Vercel.
    CapacitorHttp: { enabled: true },
    // Cookies gérés nativement : la session reste valable entre deux lancements.
    CapacitorCookies: { enabled: true },
  },
};

export default config;
