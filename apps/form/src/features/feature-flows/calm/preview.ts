// When the web preview runs inside a frame, tells the page around it which screen is showing.
import { useEffect } from 'react';
import { Platform } from 'react-native';

export function usePreviewScreen(screen: string): void {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
    window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);
}
