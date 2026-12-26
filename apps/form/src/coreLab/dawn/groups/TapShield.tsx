import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

const moment = 350;

/**
 * After a tap that posts or joins, the second half of a double tap would land on whatever the next page put in the same
 * spot. This lets it fall into nothing for a moment. The page itself changes at once. Give it a new key for each such tap.
 */
export function TapShield() {
  const [up, setUp] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setUp(false), moment);
    return () => clearTimeout(timer);
  }, []);
  return up ? <View style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="crew-tap-shield" /> : null;
}
