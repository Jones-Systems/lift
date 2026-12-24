// Browsers ignore adjustsFontSizeToFit, so a value wider than its box ended in "…" and could not be read.
import { useLayoutEffect, useRef } from 'react';
import type { View } from 'react-native';

type Styled = Pick<HTMLElement, 'clientWidth' | 'scrollWidth'> & { style: { fontSize: string } };

/** Shrinks one line of text from its full size until it fits its box. A line that already fits keeps its full size. */
export function fitText(text: Styled, fullSize: string) {
  text.style.fontSize = fullSize;
  const { clientWidth, scrollWidth } = text;
  if (clientWidth > 0 && scrollWidth > clientWidth) {
    text.style.fontSize = `${Math.floor(parseFloat(fullSize) * clientWidth / scrollWidth)}px`;
  }
}

/** Put the ref on the box around a single Text. Refits after every render and whenever the box changes size. */
export function useFitText() {
  const ref = useRef<View>(null);
  const shrunk = useRef<string | null>(null), full = useRef('');
  const fit = () => {
    const text = (ref.current as unknown as HTMLElement | null)?.firstElementChild as HTMLElement | null | undefined;
    if (!text) return;
    // Anything but our own last size was set by a render, so it is the full size.
    if (text.style.fontSize !== shrunk.current) full.current = text.style.fontSize || getComputedStyle(text).fontSize;
    fitText(text, full.current);
    shrunk.current = text.style.fontSize;
  };
  useLayoutEffect(fit);
  useLayoutEffect(() => {
    const box = ref.current as unknown as HTMLElement | null;
    if (!box) return;
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return ref;
}
