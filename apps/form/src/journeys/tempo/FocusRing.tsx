import { createElement, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { color, deep } from './tokens';

/** One quiet ring that follows the control's own corners: honey on the deep pages, spruce on anything light. A text field has its own look. */
const ring = `
:focus-visible:not([tabindex='-1']) { outline: 2px solid var(--tempo-ring, ${color.action}) !important; outline-offset: 3px; }
:where(:focus-visible) { border-radius: 16px; }
[tabindex='-1'], input:focus-visible, textarea:focus-visible { outline: none !important; }`;

/** Whether the nearest solid part behind an element is light. Clear parts are looked through. */
function onLight(from: Element, evening: Element | null | undefined) {
  for (let node = from.parentElement; node; node = node.parentElement) {
    // The page's own room is painted beside the content, not behind it: its top layer is the evening light.
    if (evening && node.contains(evening)) return Number(getComputedStyle(evening).opacity) < 0.5;
    const [red, green, blue, alpha = 1] = (getComputedStyle(node).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
    if (alpha > 0.5 && blue !== undefined) return red * 0.3 + green * 0.6 + blue * 0.1 > 128;
  }
  return true;
}

/** Keyboard users see where they are. Placed just before `Ground`, whose light it follows. */
export function FocusRing() {
  const own = useRef<Element>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const follow = (event: FocusEvent) => {
      if (event.target instanceof Element)
        document.documentElement.style.setProperty('--tempo-ring', onLight(event.target, own.current?.nextElementSibling?.lastElementChild) ? color.action : deep.honey);
    };
    document.addEventListener('focusin', follow);
    return () => document.removeEventListener('focusin', follow);
  }, []);
  return Platform.OS === 'web' ? createElement('style', { ref: own }, ring) : null;
}
