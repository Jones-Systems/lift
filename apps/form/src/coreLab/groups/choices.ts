import { Platform } from 'react-native';

// PressFeedback maps the native state and keyboard handling to RN Web. Keep a
// single Tab stop per group there without hiding any choices on native.
export function choiceProps(role: 'radio' | 'checkbox' | 'tab', active: boolean, onPress: () => void) {
  const tabIndex: 0 | -1 = role === 'checkbox' || active ? 0 : -1;
  return {
    accessibilityRole: role,
    accessibilityState: role === 'tab' ? { selected: active } : { checked: active },
    tabIndex: Platform.OS === 'web' ? tabIndex : undefined,
    onPress,
  };
}
