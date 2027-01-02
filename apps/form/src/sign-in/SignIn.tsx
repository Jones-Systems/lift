// The one way to sign in, used by every first launch, sign-in, getting back in and settings. No screen draws its own.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { SignInButtons, wayName } from './Buttons';
import { EmailForm, LinkButton, Words, type EmailStep } from './EmailForm';
import { useSignInLook } from './look';
import { part } from './tokens';
import { Canceled, previewWays, type Provider, type SignedIn, type Way, type Ways } from './ways';

/** A moment to open on, for looking at it. */
export type Moment = 'buttons' | 'waiting' | 'failed' | 'canceled' | 'unavailable' | 'email' | 'wrong' | 'new' | 'forgot' | 'sent';
type Trouble = { by: Provider; what: 'failed' | 'canceled' };
const firstStep: Partial<Record<Moment, EmailStep>> = { email: 'enter', wrong: 'enter', new: 'create', forgot: 'forgot', sent: 'sent' };
export type SignInProps = {
  /** Someone is in. Take `name` as a start, and let them confirm or change it. */ onDone: (who: SignedIn) => void;
  /** The real connections. Left out, it is a preview that signs nobody in, and says so. */ ways?: Ways;
  /** Shown, but can't be used right now. */ unavailable?: readonly Provider[];
  /** Email opens on making an account, as at the end of set-up. */ fresh?: boolean;
  /** Told when the email fields open or close, so a screen can make room. */ onEmail?: (open: boolean) => void; moment?: Moment;
};
export function SignIn({ onDone, ways = previewWays, unavailable, fresh, onEmail, moment = 'buttons' }: SignInProps) {
  const { c } = useSignInLook(), [step, setStep] = useState<EmailStep | null>(firstStep[moment] ?? null), [waiting, setWaiting] = useState<Provider | null>(moment === 'waiting' ? 'google' : null), [trouble, setTrouble] = useState<Trouble | null>(moment === 'failed' || moment === 'canceled' ? { by: 'google', what: moment } : null), stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  const open = (to: EmailStep | null) => { setStep(to); setTrouble(null); onEmail?.(to !== null); };
  const cancel = () => { stop.current?.abort(); stop.current = null; if (waiting) setTrouble({ by: waiting, what: 'canceled' }); setWaiting(null); };
  const choose = async (way: Way) => {
    if (way === 'email') { open(fresh ? 'create' : 'enter'); return; }
    const mine = new AbortController(); stop.current = mine; setTrouble(null); setWaiting(way);
    try { const who = await ways.connect(way, mine.signal); if (stop.current === mine) onDone(who); }
    catch (e) { if (stop.current === mine) setTrouble({ by: way, what: e instanceof Canceled ? 'canceled' : 'failed' }); }
    finally { if (stop.current === mine) { stop.current = null; setWaiting(null); } }
  };
  const words = { email: 'maya@example.com', password: 'a long passphrase' };
  if (step) return <View style={part.sheet}><EmailForm ways={ways} step={step} onStep={setStep} onDone={onDone} sample={moment === 'wrong' ? { ...words, wrong: true } : moment === 'sent' ? words : undefined} /><LinkButton testID="sign-in-other" label="Other ways to sign in" onPress={() => open(null)} /></View>;
  return <View style={part.sheet} testID="sign-in-ways">
    <SignInButtons onChoose={(way) => void choose(way)} waiting={waiting} unavailable={unavailable ?? (moment === 'unavailable' ? ['facebook'] : [])} />
    {waiting ? <View style={part.top}><Words live>{`Finish in the ${wayName[waiting]} window. Then you’ll come back here.`}</Words><LinkButton testID="sign-in-cancel" label="Cancel" onPress={cancel} /></View> : null}
    {trouble?.what === 'failed' ? <View accessibilityRole="alert" testID="sign-in-failed" style={[part.note, { backgroundColor: c.stopSoft }]}><Words bad role="bodyStrong">{`${wayName[trouble.by]} didn’t connect`}</Words><Words>Nothing was changed. Try again, or choose another way.</Words></View> : null}
    {trouble?.what === 'canceled' ? <View testID="sign-in-canceled" style={[part.note, { backgroundColor: c.quiet }]}><Words live>{`You left ${wayName[trouble.by]} before signing in. Nothing was changed.`}</Words></View> : null}
    {ways.sample ? <Words soft>This preview doesn’t really sign you in.</Words> : null}
  </View>;
}
