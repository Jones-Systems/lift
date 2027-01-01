// The one sign-in set: the same buttons everywhere, company names unchanged while they wait, and email fields a password manager can fill.
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Canceled, SignIn, WrongPassword, type SignedIn, type Ways } from '../../src/sign-in';

afterEach(async () => { await cleanup(); });
const ways = (patch: Partial<Ways> = {}): Ways => ({ connect: async (by) => ({ by, name: 'Kai' }), enter: async (email) => ({ by: 'email', email }), create: async (email) => ({ by: 'email', email }), forgot: async () => undefined, ...patch });
const press = (id: string) => act(async () => { fireEvent.press(screen.getByTestId(id)); }), type = (id: string, text: string) => act(async () => { fireEvent.changeText(screen.getByTestId(id), text); });

describe('the buttons', () => {
  test('come in one order with the words each company allows', async () => {
    await render(<SignIn ways={ways()} onDone={() => undefined} />);
    expect(screen.getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual(['Continue with Google', 'Continue with Apple', 'Continue with Facebook', 'Continue with email']);
    expect(screen.queryByText(/preview/)).toBeNull();
  });
  test('hand over who signed in, with the name when there is one', async () => {
    const onDone = jest.fn<(who: SignedIn) => void>(); await render(<SignIn ways={ways()} onDone={onDone} />); await press('sign-in-apple'); expect(onDone).toHaveBeenCalledWith({ by: 'apple', name: 'Kai' });
  });
  test('keep their words while one waits, rest the others, and can be canceled', async () => {
    const onDone = jest.fn(); let finish: (who: SignedIn) => void = () => undefined;
    await render(<SignIn ways={ways({ connect: () => new Promise((done) => { finish = done; }) })} onDone={onDone} />); await press('sign-in-google');
    expect(screen.getByTestId('sign-in-google').props.accessibilityState).toMatchObject({ busy: true, disabled: true }); expect(screen.getByTestId('sign-in-google').props.accessibilityLabel).toBe('Continue with Google'); expect(screen.getByTestId('sign-in-apple').props.accessibilityState).toMatchObject({ busy: false, disabled: true });
    await press('sign-in-cancel'); expect(screen.getByTestId('sign-in-canceled')).toBeTruthy(); await act(async () => finish({ by: 'google' })); expect(onDone).not.toHaveBeenCalled();
  });
  test('say calmly that someone left, and clearly that something failed', async () => {
    let fail: Error = new Canceled(); await render(<SignIn ways={ways({ connect: async () => { throw fail; } })} onDone={() => undefined} />);
    await press('sign-in-google'); expect(screen.getByTestId('sign-in-canceled')).toBeTruthy(); expect(screen.queryByTestId('sign-in-failed')).toBeNull();
    fail = new Error('no network'); await press('sign-in-facebook'); expect(screen.getByText('Facebook didn’t connect')).toBeTruthy();
  });
  test('a preview says it signs nobody in', async () => { await render(<SignIn onDone={() => undefined} />); expect(screen.getByText('This preview doesn’t really sign you in.')).toBeTruthy(); });
});

describe('email and password', () => {
  test('fields tell a password manager what they hold', async () => {
    await render(<SignIn ways={ways()} onDone={() => undefined} />); await press('sign-in-email');
    expect(screen.getByTestId('sign-in-email-field').props).toMatchObject({ autoComplete: 'username', textContentType: 'username' }); expect(screen.getByTestId('sign-in-password-field').props).toMatchObject({ autoComplete: 'current-password', textContentType: 'password', secureTextEntry: true });
    await press('sign-in-show'); expect(screen.getByTestId('sign-in-password-field').props.secureTextEntry).toBe(false);
    await press('sign-in-new'); expect(screen.getByTestId('sign-in-password-field').props).toMatchObject({ autoComplete: 'new-password', textContentType: 'newPassword' });
  });
  test('says what to fix, and keeps what was typed when the password is wrong', async () => {
    const onDone = jest.fn(); await render(<SignIn ways={ways({ enter: async () => { throw new WrongPassword(); } })} onDone={onDone} />); await press('sign-in-email'); await press('sign-in-send');
    expect(screen.getByText('Enter an email address, like name@example.com.')).toBeTruthy(); expect(screen.getByText('Enter your password.')).toBeTruthy();
    await type('sign-in-email-field', 'kai@example.com'); await type('sign-in-password-field', 'nope'); await press('sign-in-send');
    expect(screen.getByText(/don’t match/)).toBeTruthy(); expect(screen.getByTestId('sign-in-email-field').props.value).toBe('kai@example.com'); expect(onDone).not.toHaveBeenCalled();
  });
  test('a forgotten password never says whether the email has an account', async () => {
    await render(<SignIn ways={ways()} onDone={() => undefined} />); await press('sign-in-email'); await type('sign-in-email-field', 'kai@example.com'); await press('sign-in-forgot'); expect(screen.getByTestId('sign-in-email-field').props.value).toBe('kai@example.com');
    await press('sign-in-send'); expect(screen.getByText(/^If kai@example.com has a Form account/)).toBeTruthy();
  });
  test('set-up opens on making an account', async () => { await render(<SignIn fresh ways={ways()} onDone={() => undefined} />); await press('sign-in-email'); expect(screen.getByTestId('sign-in-create')).toBeTruthy(); });
});
