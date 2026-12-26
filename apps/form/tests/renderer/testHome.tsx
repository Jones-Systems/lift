import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { HomeSlotContext } from '../../src/features/contract';

/** The smallest home for shell tests that only need a way into Settings. The app passes TrainingSlot. */
export const testHome = (ctx: HomeSlotContext) => (
  <View testID="screen-today">
    <Pressable testID="a-account-entry" onPress={ctx.openSettings}><Text>Settings</Text></Pressable>
  </View>
);
