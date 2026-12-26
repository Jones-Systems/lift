// Brings a strip that has just been opened into view. Web previews only: the shared page does not expose its scroll
// position, so on a device the strip opens in place and the person scrolls.
import { useEffect, useRef } from 'react';
import { Platform, type View } from 'react-native';
import { useDemo } from '../t3t4-core/app';

export function useBringIntoView(open: boolean) {
  const { reduceMotion } = useDemo();
  const node = useRef<View>(null);
  const first = useRef(true);
  useEffect(() => {
    // One that starts open jumps into place; one you open glides.
    const behavior = first.current || reduceMotion ? 'auto' : 'smooth';
    first.current = false;
    if (!open || Platform.OS !== 'web') return undefined;
    const frame = requestAnimationFrame(() => (node.current as unknown as Element | null)?.scrollIntoView({ block: 'nearest', behavior }));
    return () => cancelAnimationFrame(frame);
  }, [open, reduceMotion]);
  return node;
}
