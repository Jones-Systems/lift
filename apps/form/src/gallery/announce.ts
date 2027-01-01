import { Platform } from 'react-native';

/** Tells a page that frames the gallery which screen shows: its name and nothing else, so it is safe for any parent. */
export function announceScreen(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}
