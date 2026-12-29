// When the web preview runs inside a frame, tells the page around it which screen is showing.
import { useEffect } from 'react';
import { Platform } from 'react-native';

/** Nothing is told while `screen` is null, because another flow is showing. */
export function usePreviewScreen(screen: string | null): void {
  useEffect(() => {
    if (!screen || Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
    window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);
}
