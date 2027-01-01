import { createElement } from 'react';
import { Platform } from 'react-native';
import { color } from './tokens';

/** One quiet green ring that follows the control's own corners. A text field has its own look. */
const ring = `
:focus-visible:not([tabindex='-1']) { outline: 2px solid ${color.action} !important; outline-offset: 3px; }
:where(:focus-visible) { border-radius: 16px; }
[tabindex='-1'], input:focus-visible, textarea:focus-visible { outline: none !important; }`;

/** Keyboard users see where they are. */
export function FocusRing() {
  return Platform.OS === 'web' ? createElement('style', null, ring) : null;
}
