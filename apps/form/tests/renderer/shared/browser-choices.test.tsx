import React from 'react';
import { expect, jest, test } from '@jest/globals';
import { ChipChoice, ChoiceRow, Segmented } from '../../../src/features/shared/ui';

// The browser version draws with this library, which passes on fewer accessibility properties than a phone does.
jest.mock('react-native', () => new Proxy(jest.requireActual<object>('react-native'), {
  get: (native, name) => (['Pressable', 'Text', 'View'].includes(String(name))
    ? jest.requireActual<object>(`react-native-web/dist/cjs/exports/${String(name)}`) : Reflect.get(native, name) as unknown),
}));
jest.mock('../../../src/features/shared/icons', () => ({ ...jest.requireActual<object>('../../../src/features/shared/icons'), Icon: () => null }));

const { renderToStaticMarkup } = jest.requireActual<{ renderToStaticMarkup(node: React.ReactNode): string }>('react-dom/server');
const tag = (html: string, testID: string) => new RegExp(`<[^>]*data-testid="${testID}"[^>]*>`).exec(html)?.[0] ?? '';
const nothing = () => {};

test('a browser is told which choices are chosen and which are not', () => {
  const html = renderToStaticMarkup(<>
    <ChoiceRow title="Regular" selected onPress={nothing} testID="row-on" />
    <ChoiceRow title="New" selected={false} multi onPress={nothing} testID="row-off" />
    <ChipChoice label="Knee" selected onPress={nothing} testID="chip-on" />
    <ChipChoice label="Hip" selected={false} onPress={nothing} testID="chip-off" />
    <Segmented items={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} selected="kg" onSelect={nothing} testID="unit" />
  </>);
  for (const id of ['row-on', 'chip-on', 'unit-kg']) expect(tag(html, id)).toContain('aria-checked="true"');
  for (const id of ['row-off', 'chip-off', 'unit-lb']) expect(tag(html, id)).toContain('aria-checked="false"');
});
