// When the exported design runs inside a review page's frame, it tells that page which screen is showing. It sends a
// screen name only, and only when there is a parent window; the app itself never depends on it.
import { useEffect } from 'react';
import { Platform } from 'react-native';

export function usePreviewScreen(screen: string) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
    window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);
}
