import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SignInSet } from '../../src/features/sets/asi';
import { ACCOUNT, bestToAdd, check, codeOf, PHONE, readContact, readTicket, routes, send, stillWork, ticketText, TICKET, together, VERSIONS } from '../../src/features/sets/asi/model';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { findGalleryPage, galleryPages } from '../../src/gallery/registry';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 44, bottom: 34, left: 0, right: 0 } };
/** Opens a take and waits for its lettering, which loads first. */
async function open(version: number, state?: string) {
  const view = await render(<SafeAreaProvider initialMetrics={METRICS}><MotionProvider reduceMotion><SignInSet version={version} state={state} /></MotionProvider></SafeAreaProvider>);
  await waitFor(() => expect(screen.getAllByRole('button').length).toBeGreaterThan(0));
  return view;
}

describe('signing in, ten takes', () => {
  test('the rules for codes, addresses, tickets and ways back in', () => {
    const first = send('rowan@example.com'), second = send(first.to, first);
    expect(check(first, codeOf(first))).toBe('ok');
    expect(check(first, '000000')).toBe('wrong');
    expect(check(second, codeOf(first))).toBe('old');
    expect(check({ ...first, stale: true }, codeOf(first))).toBe('old');
    expect(check({ ...first, tries: 4 }, '000000')).toBe('stop');
    expect(readContact('rowan@gmial.com').fix).toBe('rowan@gmail.com');
    expect([readContact('415 555 0142').kind, readContact('rowan@').kind, readContact(' ').kind]).toEqual(['number', 'unsure', 'empty']);
    expect(readTicket('hazel 4417-2O88')).toEqual({ ticket: TICKET, state: 'ok' });
    expect(readTicket(ticketText(TICKET).replace('4417', '4471')).state).toBe('slip');
    expect(routes(['number', 'phone', 'email'])).toEqual(['phone', 'email', 'number']);
    expect(stillWork(['this-phone', 'email', 'text'], ['phone', 'number', 'password', 'inbox'])).toEqual([]);
    expect(bestToAdd(['this-phone', 'email', 'text'], ['phone'])).toBe('apple');
    expect(together(PHONE.workouts, ACCOUNT.workouts)).toBe(53);
  });

  test('has a gallery page that leaves the order of the others alone', () => {
    const ids = galleryPages.map((page) => page.id);
    expect(findGalleryPage('set-asi')?.title).toBe('Signing in: ten takes');
    expect(ids.indexOf('onboarding-v3')).toBe(ids.indexOf('workout-delight') + 1);
  });

  test.each(VERSIONS.map((version, i) => [i + 1, version.states] as const))('version %i opens in every state', async (version, states) => {
    for (const state of states) {
      const view = await open(version, state);
      await view.unmount();
    }
  });

  test('a guest’s training goes into the account and can be left out again', async () => {
    await open(3, 'guest');
    await fireEvent.press(screen.getByTestId('v3-dock'));
    await fireEvent.press(screen.getByTestId('v3-offer-email'));
    await fireEvent.press(screen.getByTestId('v3-go'));
    await fireEvent.changeText(screen.getByTestId('asi-code'), '111111');
    expect(screen.getByTestId('asi-code-problem')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('asi-code-offer'));
    expect(screen.getByText('54 workouts in your account.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('v3-note-undo'));
    expect(screen.getByText('48 workouts in your account.')).toBeTruthy();
  });
});
