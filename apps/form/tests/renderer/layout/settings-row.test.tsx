// A long answer, such as three goals, wraps beside its label. It used to push the label and the arrow out of the row.
import React from 'react';
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { Dimensions, StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { L } from '../../../src/features/shared/tokens';
import { AccountRow } from '../../../src/features/shared/ui';

// Normal text size; at large text the value goes under its label instead.
const window = Dimensions.get('window'), device = Dimensions.get('screen');
beforeEach(() => { Dimensions.set({ window: { ...window, fontScale: 1 }, screen: { ...device, fontScale: 1 } }); });
afterEach(() => { Dimensions.set({ window, screen: device }); });
const styleOf = (node: { props: Record<string, unknown> }) => StyleSheet.flatten(node.props.style as object) as Record<string, unknown>;

test('a long value gives way before its label does', async () => {
  const goals = 'Get stronger, Stay independent as I age, Keep up with family';
  await render(<AccountRow label="Goals" value={goals} onPress={() => {}} />);
  expect(styleOf(screen.getByText(goals)).flexShrink).toBe(1);
  // The label takes the room that is left, and never less than this.
  expect(styleOf(screen.getByText('Goals').parent!)).toMatchObject({ flex: 1, minWidth: 2 * L.frame.minimumTarget });
});
