// Coach suggestions never sit under the composer's edge. At the default text size they are a pinned strip in the
// composer accessory, so the scrolling thread cannot slice a chip at its bottom edge; the footnote then ends the thread.
// At accessibility sizes the strip would crowd the thread, so the chips stay in the thread, stacked, as before.
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { initialState, type State } from '../../src/variants/a/model';
import { CoachAccessory, CoachScreen, type Api } from '../../src/variants/a/screens';
import { TextScaleOverride } from '../../src/variants/a/theme';

afterEach(async () => { await cleanup(); });

function stubApi() {
  const act = jest.fn();
  const api: Api = {
    act: act as unknown as Api['act'], closeSheet: jest.fn(), now: 0, reduceMotion: true, composerFocused: false, setComposerFocused: jest.fn(),
  };
  return { api, act };
}

async function mount(fontScale: number, patch: Partial<State> = {}) {
  const state: State = { ...initialState(), tab: 'coach', ...patch };
  const { api, act } = stubApi();
  await render(
    <TextScaleOverride fontScale={fontScale}>
      <CoachScreen state={state} api={api} />
      <CoachAccessory state={state} api={api} />
    </TextScaleOverride>,
  );
  return { act };
}

const THREAD = 'a-screen-coach';
const ZONE = 'a-coach-composer-zone';

describe('default text size', () => {
  test('the suggestions are pinned in the accessory, not in the scrolling thread', async () => {
    await mount(1);
    const thread = within(screen.getByTestId(THREAD));
    const zone = within(screen.getByTestId(ZONE));
    expect(thread.queryByTestId('a-coach-short-prompt')).toBeNull();
    expect(thread.queryByTestId('a-coach-explain-prompt')).toBeNull();
    expect(zone.getByTestId('a-coach-short-prompt')).toBeTruthy();
    expect(zone.getByTestId('a-coach-explain-prompt')).toBeTruthy();
    expect(zone.getByLabelText('Suggested questions')).toBeTruthy();
  });

  test('the footnote ends the thread and no longer sits in the accessory', async () => {
    await mount(1);
    expect(within(screen.getByTestId(THREAD)).getByTestId('a-coach-footnote')).toBeTruthy();
    expect(within(screen.getByTestId(ZONE)).queryByText('Sample replies, on this device.')).toBeNull();
  });

  test('the pinned chips still work', async () => {
    const { act } = await mount(1);
    await fireEvent.press(screen.getByTestId('a-coach-short-prompt'));
    expect(act).toHaveBeenCalledWith({ type: 'open-adjust', from: 'coach' }, 'a-coach-short-prompt');
    await fireEvent.press(screen.getByTestId('a-coach-explain-prompt'));
    expect(act).toHaveBeenCalledWith({ type: 'coach-explain' });
  });

  test('once the 20-minute plan is chosen only the explanation is offered', async () => {
    await mount(1, { plan: 'short' });
    const zone = within(screen.getByTestId(ZONE));
    expect(zone.queryByTestId('a-coach-short-prompt')).toBeNull();
    expect(zone.getByTestId('a-coach-explain-prompt')).toBeTruthy();
  });
});

describe('accessibility text size', () => {
  test('the suggestions stay in the thread and the accessory holds the composer alone', async () => {
    await mount(2);
    const thread = within(screen.getByTestId(THREAD));
    const zone = within(screen.getByTestId(ZONE));
    expect(thread.getByTestId('a-coach-short-prompt')).toBeTruthy();
    expect(thread.getByTestId('a-coach-explain-prompt')).toBeTruthy();
    expect(thread.getByTestId('a-coach-footnote')).toBeTruthy();
    expect(zone.queryByTestId('a-coach-short-prompt')).toBeNull();
    expect(zone.queryByLabelText('Suggested questions')).toBeNull();
  });
});
