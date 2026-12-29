// Family membership, ten takes: the shared rules (places, invitations, notice, undo), and that every version opens in every
// main state and says what stays private.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SetMfm, VERSIONS } from '../../src/features/sets/mfm';
import { compare, counts, INVITE_DAYS, NOTICE_DAYS, addDays, PLACES, preset, reducer, STATES, type Action, type Store } from '../../src/features/sets/mfm/model';

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
afterEach(async () => { await cleanup(); });
const run = (s: Store, ...actions: Action[]) => actions.reduce(reducer, s);
const who = (s: Store, id: string) => s.people.find((p) => p.id === id);

describe('the shared rules', () => {
  test('an invitation keeps a place, closes by itself, and gives the place back', () => {
    const asked = run(preset('start'), { type: 'family' }, { type: 'invite', name: 'Ruth', how: 'text' });
    expect(counts(asked)).toEqual({ taken: 1, waiting: 1, free: 3 });
    const later = run(asked, { type: 'weeks' });
    expect(who(later, 'ruth')?.status).toBe('expired');
    expect(later.now).toEqual(addDays(asked.now, INVITE_DAYS));
    expect(counts(later).free).toBe(PLACES - 1);
    expect(run(later, { type: 'join', id: 'ruth' })).toEqual(later);
  });

  test('nobody can be invited twice, or past the last place', () => {
    const asked = run(preset('invite'), { type: 'invite', name: 'Ruth', how: 'text' });
    expect(run(asked, { type: 'invite', name: ' ruth ', how: 'email' })).toBe(asked);
    const full = preset('full');
    expect(counts(full).free).toBe(0);
    expect(run(full, { type: 'invite', name: 'Ivo', how: 'text' })).toBe(full);
  });

  test('ending a place gives a month’s notice, keeps it in use, and can be undone', () => {
    const before = preset('remove'), after = run(before, { type: 'remove', id: 'sam' });
    expect(who(after, 'sam')).toMatchObject({ status: 'ending', until: addDays(before.now, NOTICE_DAYS) });
    expect(counts(after).taken).toBe(counts(before).taken);
    expect(who(run(after, { type: 'undo' }), 'sam')?.status).toBe('joined');
  });

  test('stopping leaves every place as it is until the paid year ends', () => {
    const before = preset('stop'), after = run(before, { type: 'stop' });
    expect(after.plan).toBe('stopping');
    expect(after.people).toEqual(before.people);
    expect(run(after, { type: 'keep' }).plan).toBe('family');
  });

  test('the sums say when single memberships cost less', () => {
    expect(compare(1).less).toBeLessThan(0);
    expect(compare(2).less).toBeCloseTo(9.99);
  });

});

describe('the ten versions', () => {
  test.each(VERSIONS.map((v, i) => [v.title, i + 1] as const))('%s opens in every state', async (_title, version) => {
    for (const state of [null, ...STATES]) {
      await render(<SetMfm version={version} state={state} />);
      expect(screen.getByTestId('mfm-phone')).toBeTruthy();
      await cleanup();
    }
    await render(<SetMfm version={version} state="home" />);
    expect(screen.getAllByText(/training, body, pain or food notes/).length).toBeGreaterThan(0);
  });

  test('version 1: buy, fill a place, take it back, undo', async () => {
    await render(<SetMfm version={1} state="start" />);
    await fireEvent.press(screen.getByTestId('v1-change'));
    await fireEvent.press(screen.getByTestId('mfm-apple-ok'));
    await fireEvent.changeText(screen.getByTestId('v1-name'), 'Ruth');
    await fireEvent.press(screen.getByTestId('v1-send'));
    await fireEvent.press(screen.getByTestId('v1-withdraw'));
    expect(screen.queryByTestId('v1-withdraw')).toBeNull();
    await fireEvent.press(screen.getByTestId('mfm-undo'));
    expect(screen.getByTestId('v1-withdraw')).toBeTruthy();
  });

  test('version 9: the table answers every row, and the other phone reads the same line', async () => {
    await render(<SetMfm version={9} state="home" />);
    expect(screen.getByLabelText('Training. Sam: yes. You: no.')).toBeTruthy();
    expect(screen.getByText(/Has a place since/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('v9-see'));
    expect(screen.getByTestId('v9-mirror')).toBeTruthy();
    expect(screen.getByText(/Has a place since/)).toBeTruthy();
    expect(screen.getByLabelText('Training. You: yes. Alex: no.')).toBeTruthy();
  });
});
