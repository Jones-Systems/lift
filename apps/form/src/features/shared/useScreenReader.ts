// Live VoiceOver/TalkBack state. Unresolved reads as enabled, so a first frame is never animated for a reader.
// The reading is cached at module level and warmed on import, so a screen that mounts later (a results page, a
// sheet) already knows the answer on its first frame; each hook still re-reads and subscribes for live changes.
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

let known: boolean | null = null;

function read(): Promise<boolean> {
  if (typeof AccessibilityInfo?.isScreenReaderEnabled !== 'function') return Promise.resolve(false);
  return Promise.resolve(AccessibilityInfo.isScreenReaderEnabled()).then((value) => { known = value; return value; });
}

void read().catch(() => undefined);

export function useScreenReaderEnabled(): boolean {
  const [enabled, setEnabled] = useState<boolean | null>(known);
  useEffect(() => {
    let live = true;
    void read().then((value) => { if (live) setEnabled(value); }, () => undefined);
    const subscription = AccessibilityInfo.addEventListener?.('screenReaderChanged', (value: boolean) => {
      known = value;
      setEnabled(value);
    });
    return () => { live = false; subscription?.remove(); };
  }, []);
  return enabled ?? true;
}
