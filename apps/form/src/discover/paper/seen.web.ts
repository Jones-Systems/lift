import { useEffect, useRef, useState } from 'react';
import type { View } from 'react-native';

/** True once the piece has come into view. */
export function useSeen(skip: boolean) {
  const ref = useRef<View>(null);
  const [seen, setSeen] = useState(skip);
  useEffect(() => {
    if (seen) return;
    const node = ref.current as unknown as HTMLElement | null;
    if (!node || typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setSeen(true); observer.disconnect(); }
    }, { rootMargin: '0px 0px -6% 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [seen]);
  return { ref, seen };
}
