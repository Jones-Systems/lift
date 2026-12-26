import { Platform, type AccessibilityRole, type AccessibilityState } from 'react-native';

/** React Native Web reads aria props, not `accessibilityState`: the same facts, in the word each role uses for "chosen". */
export function ariaState(role: AccessibilityRole | undefined, state: AccessibilityState | undefined): Record<string, boolean | undefined> {
  if (Platform.OS !== 'web' || !state) return {};
  const chosen = role === 'tab' ? 'aria-selected' : role === 'radio' ? 'aria-checked' : 'aria-pressed';
  const on = state.checked === undefined ? state.selected : state.checked === true;
  return { [chosen]: on, 'aria-expanded': state.expanded ?? undefined, 'aria-disabled': state.disabled ?? undefined };
}
