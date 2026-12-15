import { Platform, type AccessibilityRole, type AccessibilityState } from 'react-native';
import type { KeyboardEvent as WebKey } from 'react';

// RN Web maps the explicit aria-* properties. Its PressResponder already
// activates buttons with Space and every control with Enter. Do not re-fire them.
function activateChoice(event: WebKey<HTMLElement>) {
  if (event.defaultPrevented || event.target !== event.currentTarget ||
      event.altKey || event.ctrlKey || event.metaKey) return;
  const node = event.currentTarget;
  if (node.getAttribute('aria-disabled') === 'true') return;
  if (event.key === ' ' || event.key === 'Spacebar') {
    if (node.tagName === 'INPUT' || node.tagName === 'BUTTON') return;
    event.preventDefault();
    if (!event.repeat) node.click();
    return;
  }
  const role = node.getAttribute('role');
  if (role !== 'radio' && role !== 'tab') return;
  const selector = role === 'radio' ? '[role="radiogroup"]' : '[role="tablist"]';
  const group = node.closest(selector);
  if (!group) return;
  const items = Array.from(group.querySelectorAll<HTMLElement>('[role="' + role + '"]'))
    .filter(el => el.closest(selector) === group && el.getAttribute('aria-disabled') !== 'true');
  const i = items.indexOf(node);
  if (i < 0) return;
  let next;
  switch (event.key) {
    case 'Home': next = 0; break;
    case 'End': next = items.length - 1; break;
    case 'ArrowLeft': case 'ArrowUp': next = (i + items.length - 1) % items.length; break;
    case 'ArrowDown': case 'ArrowRight': next = (i + 1) % items.length; break;
    default: return;
  }
  event.preventDefault();
  if (next !== i) {
    const target = items[next];
    target.focus({ preventScroll: true });
    target.click();
    // The enclosing screen has a persistent header and a separate footer.
    // Re-center after a selection may have reflowed the stack at large text.
    requestAnimationFrame(() => {
      if (target.isConnected && target === target.ownerDocument.activeElement) {
        target.scrollIntoView({ block: 'center', inline: 'nearest' });
      }
    });
  }
}

export function webChoice(role: AccessibilityRole, state?: AccessibilityState) {
  if (Platform.OS !== 'web') return {};
  const { selected, checked, expanded, busy } = state ?? {};
  return {
    ...(checked === undefined ? {} : { 'aria-checked': checked }),
    ...(selected === undefined ? {} : role === 'button' ? { 'aria-pressed': selected } : { 'aria-selected': selected }),
    ...(expanded === undefined ? {} : { 'aria-expanded': expanded }),
    ...(busy === undefined ? {} : { 'aria-busy': busy }),
    ...(['radio', 'switch', 'checkbox', 'tab'].includes(role) ? { onKeyDown: activateChoice } : {}),
  };
}
