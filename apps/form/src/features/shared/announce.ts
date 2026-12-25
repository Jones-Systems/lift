import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Says `text` aloud when it appears or changes; nothing while it is empty. Use it for a result or a wait that
 * arrives without a Notice: React Native does nothing with `accessibilityLiveRegion` on iPhone.
 * Pass `queue` for a detail that appears together with a Notice, so it waits its turn instead of cutting it off.
 */
export function useAnnounce(text: string | null | undefined, queue = false) {
  useEffect(() => {
    if (!text) return;
    if (queue) AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue });
    else AccessibilityInfo.announceForAccessibility(text);
  }, [text, queue]);
}
