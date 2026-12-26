import { Platform } from 'react-native';
import { useStudioFontScale } from '../typeScale';

/**
 * Browsers have no Dynamic Type, so the walkthrough accepts `&text=150` or `&text=200` to show larger text.
 * Phones use the person's own setting and this stays 1.
 */
export const previewText = (() => {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.location?.search) return 1;
  const asked = Number(new URLSearchParams(window.location.search).get('text'));
  return asked >= 100 && asked <= 300 ? asked / 100 : 1;
})();

/** How much larger than standard the text is drawn, from the phone's setting or the preview link. */
export const useTextScale = () => useStudioFontScale() * previewText;
