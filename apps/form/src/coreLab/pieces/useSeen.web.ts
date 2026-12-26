import { useEffect, useRef, useState } from 'react';
import type { View } from 'react-native';

/** True once `share` of the part has scrolled into view. It never goes back: a part comes to life one time. */
export function useSeen(share = 0.35): { ref: { current: View | null }; seen: boolean } {
  const ref = useRef<View | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current as unknown as Element | null;
    if (seen) return undefined;
    if (!element || typeof IntersectionObserver === 'undefined') { setSeen(true); return undefined; }
    const watch = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setSeen(true);
    }, { threshold: share });
    watch.observe(element);
    return () => watch.disconnect();
  }, [seen, share]);
  return { ref, seen };
}
