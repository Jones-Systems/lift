// Email and password in plain fields. Password managers can fill, save and suggest: every field says what it holds.
import { useRef, useState, type ReactNode, type Ref } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { AUTH_COPY, PASSWORD_MIN, passwordHint } from '../features/auth/authForm';
import { BusyIndicator } from '../features/shared/inline';
import { Txt } from '../variants/a/primitives';
import { useInputType } from '../variants/a/theme';
import { useSignInLook } from './look';
import { part } from './tokens';
import { WrongPassword, type SignedIn, type Ways } from './ways';

export type EmailStep = 'enter' | 'create' | 'forgot' | 'sent';
export const Words = ({ children, soft, bad, role = 'body', live }: { children: ReactNode; soft?: boolean; bad?: boolean; role?: 'body' | 'bodyStrong' | 'meta' | 'pageTitle'; live?: boolean }) => { const { c } = useSignInLook(); return <Txt role={role} accessibilityRole={role === 'pageTitle' ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} style={{ color: bad ? c.stop : soft ? c.soft : c.ink }}>{children}</Txt>; };
export function LinkButton({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const { c } = useSignInLook(); return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [part.link, { justifyContent: 'center', alignSelf: 'center' }, pressed && part.off]}><Txt role="bodyStrong" style={{ color: c.action, textAlign: 'center' }}>{label}</Txt></Pressable>;
}
function Main({ label, busy, onPress, testID }: { label: string; busy?: boolean; onPress: () => void; testID?: string }) {
  const { c } = useSignInLook();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={onPress} style={({ pressed }) => [part.main, { backgroundColor: pressed ? c.actionDown : c.action, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: part.stack.gap }]}>{busy ? <BusyIndicator decorative size={part.wait} color={c.onAction} /> : null}<Txt role="button" style={{ color: c.onAction, textAlign: 'center' }}>{label}</Txt></Pressable>;
}
function Entry({ label, bad, help, end, inputRef, ...rest }: TextInputProps & { label: string; /** What is wrong, and how to put it right. */ bad?: string | null; help?: string | null; end?: ReactNode; inputRef?: Ref<TextInput> }) {
  const { c } = useSignInLook(), type = useInputType('body'), [focus, setFocus] = useState(false);
  return <View style={part.label}><Words role="bodyStrong">{label}</Words>
    <View style={[part.input, { flexDirection: 'row', alignItems: 'center', backgroundColor: c.field, borderColor: bad ? c.stop : focus ? c.action : c.line }, (bad || focus) && part.inputBad]}>
      <TextInput ref={inputRef} accessibilityLabel={label} accessibilityHint={bad ?? help ?? undefined} aria-invalid={!!bad} autoCapitalize="none" autoCorrect={false} {...type.scaling} {...rest} onFocus={() => setFocus(true)} onBlur={(e) => { setFocus(false); rest.onBlur?.(e); }} style={[type.style, { flex: 1, minWidth: 0, minHeight: part.show.minHeight, color: c.ink, outlineStyle: 'solid', outlineWidth: 0 }]} />{end}
    </View>{bad ? <Words bad live>{bad}</Words> : help ? <Words soft>{help}</Words> : null}</View>;
}
const looksRight = (email: string) => /^\S+@\S+\.\S+$/.test(email.trim());

export function EmailForm({ ways, step, onStep, onDone, sample }: { ways: Ways; step: EmailStep; onStep: (step: EmailStep) => void; onDone: (who: SignedIn) => void; /** Ready-made words, to look at one moment. */ sample?: { email?: string; password?: string; wrong?: boolean } }) {
  const { c } = useSignInLook(), [email, setEmail] = useState(sample?.email ?? ''), [password, setPassword] = useState(sample?.password ?? ''), [shown, setShown] = useState(false), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [trouble, setTrouble] = useState<'wrong' | 'failed' | null>(sample?.wrong ? 'wrong' : null), next = useRef<TextInput>(null), create = step === 'create';
  const badEmail = tried && !looksRight(email) ? AUTH_COPY.emailInvalid : null, badPassword = trouble === 'wrong' ? 'That email and password don’t match. Check both, or choose a new password.' : tried && create && password.length < PASSWORD_MIN ? AUTH_COPY.passwordShort : tried && !password ? 'Enter your password.' : null;
  const go = (to: EmailStep) => { setTried(false); setTrouble(null); onStep(to); };
  const send = async () => {
    setTried(true); setTrouble(null); if (busy || !looksRight(email) || (step !== 'forgot' && (create ? password.length < PASSWORD_MIN : !password))) return;
    setBusy(true);
    try { if (step === 'forgot') { await ways.forgot(email.trim()); go('sent'); } else onDone(await (create ? ways.create : ways.enter)(email.trim(), password)); }
    catch (e) { setTrouble(e instanceof WrongPassword ? 'wrong' : 'failed'); } finally { setBusy(false); }
  };
  if (step === 'sent') return <View style={part.sheet} testID="sign-in-sent"><View style={part.top}><Words role="pageTitle">Check your email</Words><Words>{`If ${email.trim() || 'that address'} has a Form account, a link to choose a new password is on its way. It can take a few minutes.`}</Words></View>{ways.sample ? <Words soft>This preview didn’t send anything.</Words> : null}<Main testID="sign-in-back-to-enter" label="Back to signing in" onPress={() => go('enter')} /><LinkButton label="Use another email" onPress={() => go('forgot')} /></View>;
  return <View style={part.sheet} testID={`sign-in-${step}`}>
    <View style={part.top}><Words role="pageTitle">{step === 'forgot' ? 'Choose a new password' : create ? 'Create your account' : 'Sign in with email'}</Words>{step === 'forgot' ? <Words>Enter your email and we’ll send you a link.</Words> : null}</View>
    <View style={part.inputs}>
      <Entry testID="sign-in-email-field" label="Email" value={email} onChangeText={(x) => { setEmail(x); setTrouble(null); }} bad={badEmail} keyboardType="email-address" inputMode="email" autoComplete="username" textContentType="username" returnKeyType={step === 'forgot' ? 'send' : 'next'} onSubmitEditing={() => (step === 'forgot' ? void send() : next.current?.focus())} submitBehavior="submit" />
      {step === 'forgot' ? null : <Entry inputRef={next} testID="sign-in-password-field" label="Password" value={password} onChangeText={(x) => { setPassword(x); setTrouble(null); }} bad={badPassword} help={create ? passwordHint('create', password) : null} secureTextEntry={!shown} autoComplete={create ? 'new-password' : 'current-password'} textContentType={create ? 'newPassword' : 'password'} passwordRules={create ? `minlength: ${PASSWORD_MIN};` : undefined} returnKeyType="done" onSubmitEditing={() => void send()}
        end={<Pressable testID="sign-in-show" accessibilityRole="switch" accessibilityLabel="Show password" accessibilityState={{ checked: shown }} onPress={() => setShown(!shown)} style={({ pressed }) => [part.show, { marginRight: -part.show.paddingHorizontal, alignItems: 'center', justifyContent: 'center' }, pressed && part.off]}><Txt role="bodyStrong" style={{ color: c.action }}>{shown ? 'Hide' : 'Show'}</Txt></Pressable>} />}
    </View>
    {trouble === 'failed' ? <View accessibilityRole="alert" style={[part.note, { backgroundColor: c.stopSoft }]}><Words bad role="bodyStrong">We couldn’t reach Form</Words><Words>Nothing was changed. Check your connection and try again.</Words></View> : null}
    <Main testID="sign-in-send" busy={busy} label={busy ? (step === 'forgot' ? 'Sending…' : create ? 'Creating your account…' : 'Signing in…') : step === 'forgot' ? 'Send the link' : create ? 'Create account' : 'Sign in'} onPress={() => void send()} />
    <View>{step === 'enter' ? <><LinkButton testID="sign-in-forgot" label="I forgot my password" onPress={() => go('forgot')} /><LinkButton testID="sign-in-new" label="I’m new here" onPress={() => go('create')} /></> : <LinkButton testID="sign-in-have" label={step === 'forgot' ? 'Back to signing in' : 'I already have an account'} onPress={() => go('enter')} />}</View>
  </View>;
}
