// The shared sign-in set in the app's own colors. Every first launch, sign-in, getting back in and settings uses this one.
import { SignIn as Base, SignInLook, type SignInProps } from '../sign-in';
import { useLook } from './look';

export type { Moment, SignedIn } from '../sign-in';
export function SignIn(props: SignInProps) {
  const { c, calm } = useLook();
  return <SignInLook calm={calm} colors={{ page: c.page, ink: c.ink, soft: c.soft, line: c.soft, field: c.panel, quiet: c.quiet, action: c.action, actionDown: c.actionDown, onAction: c.onAction, stop: c.stop, stopSoft: c.stopSoft }}><Base {...props} /></SignInLook>;
}
