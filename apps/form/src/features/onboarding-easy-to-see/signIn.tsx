// The app's one sign-in set, in the light and word size chosen here. The buttons, the email fields and every message belong to the set.
import { SignIn as Shared, type SignedIn } from '../../whole/SignIn';
import { LookProvider, textScale } from '../../whole/look';
import { useLook } from './look';
import { APP_PALETTE, APP_TEXT } from './tokens';
import type { Answers } from './model';

export type { SignedIn };
export function SignIn(props: { onDone: (who: SignedIn) => void; /** Opens email on making an account. */ fresh?: boolean; onEmail?: (open: boolean) => void }) {
  const look = useLook();
  return <LookProvider palette={APP_PALETTE[look.light]} scale={textScale[APP_TEXT[look.size]]} calm={look.still}><Shared {...props} /></LookProvider>;
}
const NAMES: Readonly<Record<NonNullable<Answers['signedIn']>, string>> = { apple: 'Apple', google: 'Google', facebook: 'Facebook', email: 'Form' };
/** "Google", or "Form" for an email and a password. */
export const accountName = (by: NonNullable<Answers['signedIn']>) => NAMES[by];
