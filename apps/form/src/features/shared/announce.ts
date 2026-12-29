import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useScreenHidden } from './screenFocus';

/**
 * Says `text` aloud when it appears or changes; nothing while it is empty. Use it for a result or a wait that
 * arrives without a Notice: React Native does nothing with `accessibilityLiveRegion` on iPhone.
 * Pass `queue` for a detail that appears together with a Notice, so it waits its turn instead of cutting it off.
 */
export function useAnnounce(text: string | null | undefined, queue = false) {
  const hidden = useScreenHidden();
  // Do not interrupt another page, or replay a past result when this page returns.
  useEffect(() => {
    if (!text || hidden) return;
    if (queue) AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue });
    else AccessibilityInfo.announceForAccessibility(text);
  }, [text, queue]);
}
