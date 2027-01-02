// The shared sign-in set in the app's own colors. Every first launch, sign-in, getting back in and settings uses this one.
import { createContext, useContext } from 'react';
import { SignIn as Base, SignInLook, type SignedIn, type SignInProps } from '../sign-in';
import { useLook } from './look';

export type { Moment, SignedIn } from '../sign-in';
/** First launch hears who signed in from here, so no design has to hand it over. */
export const SignInHeard = createContext<(who: SignedIn) => void>(() => undefined);
export function SignIn({ onDone, ...props }: SignInProps) {
  const { c, calm } = useLook(), heard = useContext(SignInHeard);
  return <SignInLook calm={calm} colors={{ page: c.page, ink: c.ink, soft: c.soft, line: c.soft, field: c.panel, quiet: c.quiet, action: c.action, actionDown: c.actionDown, onAction: c.onAction, stop: c.stop, stopSoft: c.stopSoft }}><Base {...props} onDone={(who) => { heard(who); onDone(who); }} /></SignInLook>;
}
