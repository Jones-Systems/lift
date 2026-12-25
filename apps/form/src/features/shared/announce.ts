import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Says `text` aloud when it appears or changes; nothing while it is empty. Use it for a result or a wait that
 * arrives without a Notice: React Native does nothing with `accessibilityLiveRegion` on iPhone.
 */
export function useAnnounce(text: string | null | undefined) {
  useEffect(() => { if (text) AccessibilityInfo.announceForAccessibility(text); }, [text]);
}
