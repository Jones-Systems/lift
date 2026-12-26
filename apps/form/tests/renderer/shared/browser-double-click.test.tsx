/** @jest-environment jsdom */
// In a browser a button answers a click, which no touch handler can stop. The second click of a double click must do nothing either.
import React, { act, useState } from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { Pressable, Text } from 'react-native';
import { Settled } from '../../../src/features/shared/Settled';

jest.mock('react-native', () => new Proxy(jest.requireActual<object>('react-native'), {
  get: (native, name) => (['Platform', 'Pressable', 'Text', 'View'].includes(String(name))
    ? jest.requireActual<object>(`react-native-web/dist/cjs/exports/${String(name)}`) : Reflect.get(native, name) as unknown),
}));

const { createRoot } = jest.requireActual<{ createRoot(at: Element): { render(node: React.ReactNode): void; unmount(): void } }>('react-dom/client');
let root: ReturnType<typeof createRoot>;
beforeEach(() => { jest.useFakeTimers(); root = createRoot(document.body.appendChild(document.createElement('div'))); });
afterEach(async () => { await act(async () => root.unmount()); document.body.replaceChildren(); jest.useRealTimers(); });

const pressed: string[] = [];
function Steps() {
  const [step, setStep] = useState(1);
  return <Settled page={step}><Pressable testID="next" onPress={() => { pressed.push(`step ${step}`); setStep(step + 1); }}><Text>{`Step ${step}`}</Text></Pressable></Settled>;
}
const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
/** `detail` counts the clicks of a pointer; a keyboard or a screen reader sends 0. */
const click = (detail: number) => act(async () => {
  document.querySelector('[data-testid="next"] *')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }));
});

test('in a browser, a double click presses only the button it was meant for', async () => {
  pressed.length = 0;
  await act(async () => root.render(<Steps />));
  await click(1);
  expect(pressed).toEqual([]);
  await wait(500); await click(1); await wait(300); await click(2);
  expect(pressed).toEqual(['step 1']);
  await wait(200); await click(1);
  expect(pressed).toEqual(['step 1', 'step 2']);
});

test('a keyboard or a screen reader is not held up', async () => {
  pressed.length = 0;
  await act(async () => root.render(<Steps />));
  await click(0); await click(0);
  expect(pressed).toEqual(['step 1', 'step 2']);
});
