import { useEffect, useState } from 'react';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { apiUrl } from './api';

// Sur le web, l'image est servie par le même domaine : un <img src> classique suffit.
// Dans l'app Android, la WebView n'envoie pas le cookie de session au backend Vercel
// pour une simple balise <img> (cookie tiers). On télécharge donc l'image via
// CapacitorHttp, qui porte le cookie, et on l'affiche en data URL.
const cache = new Map<string, string>();

export function useReceiptSrc(path: string | null): string | undefined {
  const native = Capacitor.isNativePlatform();
  const [loaded, setLoaded] = useState<{ path: string; src: string } | null>(null);

  useEffect(() => {
    if (!path || !native || cache.has(path)) return;
    let cancelled = false;
    CapacitorHttp.get({ url: apiUrl(path), responseType: 'blob' })
      .then((response) => {
        if (response.status >= 400 || typeof response.data !== 'string') throw new Error(`HTTP ${response.status}`);
        const header = Object.entries(response.headers ?? {}).find(([key]) => key.toLowerCase() === 'content-type')?.[1];
        const type = (header ?? 'image/jpeg').split(';')[0];
        const dataUrl = response.data.startsWith('data:') ? response.data : `data:${type};base64,${response.data}`;
        cache.set(path, dataUrl);
        if (!cancelled) setLoaded({ path, src: dataUrl });
      })
      .catch((error) => console.warn('Justificatif non chargé', path, error));
    return () => { cancelled = true; };
  }, [path, native]);

  if (!path) return undefined;
  if (!native) return apiUrl(path);
  return cache.get(path) ?? (loaded?.path === path ? loaded.src : undefined);
}
