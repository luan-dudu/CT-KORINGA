import { Capacitor } from '@capacitor/core';

/** Endereço público da API — usado pelo app nativo (no site é relativo: /api) */
const REMOTE_ORIGIN = (import.meta.env.VITE_REMOTE_ORIGIN as string | undefined) || 'https://ct-koringa.netlify.app';

/** true quando roda dentro do app Android/iOS (Capacitor) */
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

/**
 * Modo "app" (telas com abas): no app nativo ou, para pré-visualizar no navegador,
 * em /app ou com ?app na URL.
 */
export const isAppMode = (): boolean => {
  if (isNativeApp()) return true;
  const { pathname, search } = window.location;
  return pathname === '/app' || pathname.startsWith('/app/') || new URLSearchParams(search).has('app');
};

/** Base das chamadas à API */
export const API_BASE = isNativeApp() ? `${REMOTE_ORIGIN}/api` : '/api';

/** Converte caminhos relativos do servidor (/assets/...) em absolutos quando necessário */
export const PUBLIC_ORIGIN = REMOTE_ORIGIN;
