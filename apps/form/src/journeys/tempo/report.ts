import { useEffect } from 'react';
import { Platform } from 'react-native';

type Entry = { name: string; level: number };
const open: Entry[] = [];
let last = '';
function tell() {
  const top = open.reduce<Entry | undefined>((best, entry) => !best || entry.level >= best.level ? entry : best, undefined);
  if (!top || top.name === last) return;
  last = top.name;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent !== window) {
    window.parent.postMessage({ type: 'form-preview:screen', screen: top.name }, '*');
  }
}
/** Tells a surrounding preview frame which screen is showing. Sheets (level 2) outrank steps (1) and pages (0). */
export function useScreenName(name: string | null, level = 0) {
  useEffect(() => {
    if (!name) return;
    const entry = { name, level };
    open.push(entry);
    // Wait for the rest of this change, so only the settled screen is named.
    const settle = setTimeout(tell);
    return () => { clearTimeout(settle); open.splice(open.indexOf(entry), 1); setTimeout(tell); };
  }, [name, level]);
}
