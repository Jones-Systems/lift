import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True while VoiceOver is on. */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isScreenReaderEnabled().then(value => { if (live) setOn(value); }, () => {});
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => { live = false; subscription.remove(); };
  }, []);
  return on;
}
