import { Capacitor } from '@capacitor/core';

/**
 * Adresse du backend pour l'appli mobile (Capacitor).
 * - Navigateur (pnpm dev / site web) : chaîne vide, les appels restent relatifs (/api/...)
 *   et passent par le proxy Vite ou le même domaine.
 * - Appli Android/iOS : les fichiers sont servis localement, donc /api/... doit être
 *   envoyé vers le backend en ligne (VITE_API_URL).
 */
const API_BASE = Capacitor.isNativePlatform()
  ? (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')
  : '';

/** Préfixe un chemin /api/... avec l'adresse du backend quand l'appli tourne sur mobile. */
export function apiUrl(path: string): string {
  return API_BASE && path.startsWith('/api') ? `${API_BASE}${path}` : path;
}

/**
 * Sur mobile, redirige tous les fetch('/api/...') vers le backend, avec les cookies.
 * Les requêtes passent par la couche HTTP native (CapacitorHttp) : pas de CORS,
 * et le cookie de session est conservé par CapacitorCookies.
 */
export function installApiBase(): void {
  if (!API_BASE) return;
  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) =>
    typeof input === 'string' && input.startsWith('/api')
      ? nativeFetch(`${API_BASE}${input}`, { ...init, credentials: 'include' })
      : nativeFetch(input, init);
}
