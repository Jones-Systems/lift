import { createElement } from 'react';
import { Platform } from 'react-native';
import { focusRing } from './tokens';

/** Browsers draw a thin black focus outline that disappears on evergreen. Keyboard users get a marigold ring with a dark edge. */
export function FocusRing() {
  return Platform.OS === 'web' ? createElement('style', null, focusRing) : null;
}
