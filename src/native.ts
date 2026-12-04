/**
 * Integração com o app nativo (Capacitor). No navegador, tudo aqui é inofensivo.
 */
import { App as CapApp } from '@capacitor/app';
import { AppLauncher } from '@capacitor/app-launcher';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { isNativeApp } from './platform';

// ---------------------------------------------------------------------------
// Botão "voltar" (Android): pilha de handlers — o mais recente decide primeiro.
// Cada handler devolve true se tratou o voltar (ex.: fechou um modal).
// ---------------------------------------------------------------------------
type BackHandler = () => boolean;
const backHandlers: BackHandler[] = [];

export const pushBackHandler = (fn: BackHandler): (() => void) => {
  backHandlers.push(fn);
  return () => {
    const i = backHandlers.lastIndexOf(fn);
    if (i >= 0) backHandlers.splice(i, 1);
  };
};

/** Abre um link fora do app (WhatsApp, Instagram, Maps...) */
export const openExternal = async (url: string): Promise<void> => {
  if (!isNativeApp()) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  try {
    await AppLauncher.openUrl({ url });
  } catch {
    window.open(url, '_system');
  }
};

const isExternalHref = (href: string): boolean => {
  try {
    const u = new URL(href, window.location.href);
    return /^(https?|mailto|tel|geo):$/.test(u.protocol) && u.origin !== window.location.origin;
  } catch {
    return false;
  }
};

let initialized = false;

export const initNative = async (): Promise<void> => {
  if (initialized || !isNativeApp()) return;
  initialized = true;
  document.documentElement.classList.add('native-app');

  // Links externos (<a href="https://wa.me/...">) abrem no app correspondente
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (!isExternalHref(href)) return;
      e.preventDefault();
      void openExternal(new URL(href, window.location.href).toString());
    },
    true,
  );

  // window.open(url) também vai para fora do app
  const nativeOpen = window.open.bind(window);
  window.open = ((url?: string | URL, target?: string, features?: string) => {
    if (url && isExternalHref(String(url))) {
      void openExternal(String(url));
      return null;
    }
    return nativeOpen(url, target, features);
  }) as typeof window.open;

  // Botão voltar do Android
  void CapApp.addListener('backButton', () => {
    for (let i = backHandlers.length - 1; i >= 0; i--) {
      if (backHandlers[i]()) return;
    }
    void CapApp.exitApp();
  });

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#08080b' });
  } catch {
    /* iOS não suporta cor de fundo — ignorado */
  }

  // Esconde a tela de abertura depois que o React desenhou a primeira tela
  requestAnimationFrame(() => {
    setTimeout(() => void SplashScreen.hide({ fadeOutDuration: 250 }), 150);
  });
};
