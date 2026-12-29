// 3. The app is open from the first moment, with one box resting at the bottom. Type an email or a mobile number and Form works
// out the rest: new or returning is never asked, and never said until the code proves who it is. The pattern is a browser’s
// address bar, which stays out of the way, takes anything, and works out what you meant.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home } from './home';
import { Btn, Code, Erase, Field, Link, Pair, Rise, SetNow, Slip, T, Tap, useCode, useLook, useSession, useStage, useSteps, useSystem, WayBtn, You } from './kit';
import { ACCOUNT, EMAIL, many, mask, NUMBER, PASSWORD_MIN, PHONE, readContact } from './model';

/** What the panel over Today shows. `home` is no panel at all. */
type At = 'home' | 'box' | 'code' | 'name' | 'account';
type Who = 'nobody' | 'back' | 'new';
const FIRST: Record<string, { at: At; text: string }> = {
  open: { at: 'home', text: '' }, guest: { at: 'home', text: '' }, back: { at: 'home', text: EMAIL }, in: { at: 'home', text: EMAIL }, typed: { at: 'box', text: NUMBER }, typo: { at: 'box', text: 'rowan@exmaple.com' },
};

export function V3({ state }: { state: string }) {
  const first = FIRST[state] ?? { at: 'code' as At, text: EMAIL }, steps = useSteps<At>(first.at), look = useLook(), session = useSession(), { bottom } = useStage();
  const [text, setText] = useState(first.text), [known, setKnown] = useState(state === 'back'), [who, setWho] = useState<Who>(state === 'in' ? 'back' : 'nobody'), [kept, setKept] = useState(state === 'guest'), [moved, setMoved] = useState(false);
  const [note, setNote] = useState<{ text: string; warn?: boolean; undo?: () => void; does?: string } | null>(null), [help, setHelp] = useState(state === 'nocode'), [hidden, setHidden] = useState(false), [typing, setTyping] = useState(false);
  const [password, setPassword] = useState(''), [usePass, setUsePass] = useState(false), [passNote, setPassNote] = useState<string | null>(null), [name, setName] = useState(''), [sure, setSure] = useState(false);
  const read = readContact(text), ready = read.kind === 'email' || read.kind === 'number', texted = read.kind === 'number';

  const close = () => { steps.swap('home'); setHelp(false); setUsePass(false); setPassword(''); setPassNote(null); setSure(false); };
  const arrive = (as: Who) => {
    setWho(as); setKnown(true); close();
    const words = as === 'back' ? 'Welcome back.' : 'Your account is ready.';
    if (!kept) { setNote({ text: words }); return; }
    setMoved(true); setNote({ text: `${words} The ${PHONE.workouts} from this phone went in too.`, does: 'Leave them out', undo: () => { setMoved(false); setNote({ text: `Left out. Those ${PHONE.workouts} are on this phone only.` }); } });
  };
  // A code is what proves the address, so this is the first moment Form can say whether someone is new.
  const code = useCode(first.text || EMAIL, state === 'expired' ? { stale: true } : undefined, () => { if (texted) steps.swap('name'); else arrive('back'); }, state === 'wrong' ? '482931' : state === 'expired' ? '482913' : '');
  const system = useSystem(() => { setText(EMAIL); arrive('back'); }, (way) => setNote({ text: `${way === 'apple' ? 'Apple' : 'Google'} didn’t finish. Nothing changed.`, warn: true }));
  const open = () => { setNote(null); setTyping(true); steps.go('box'); };
  const go = () => { if (!ready) return; code.again(read.shown); setHelp(false); setUsePass(false); setNote(null); steps.go('code'); };

  const wipe = () => { const had = kept, sets = session.done; setKept(false); session.set(0); setNote({ text: 'Removed from this phone.', undo: () => { setKept(had); session.set(sets); setNote(null); } }); };
  const signedIn = who !== 'nobody', total = who === 'back' ? ACCOUNT.workouts + (moved ? PHONE.workouts : 0) : who === 'new' ? (moved ? PHONE.workouts : 0) : kept ? PHONE.workouts : 0;
  const dock = signedIn || hidden ? undefined : (
    <Tap label={known ? `Carry on as ${mask(text)}` : kept ? 'Keep this with an email or mobile number' : 'Sign in or start an account with an email or mobile number'} onPress={open} testID="v3-dock" style={[s.dock, { borderColor: look.mistDeep, backgroundColor: look.raise, borderRadius: look.buttonRound }]}>
      <T color={known ? look.ink : look.soft} style={s.shrink}>{known ? mask(text) : 'Email or mobile number'}</T><T kind="strong" color={look.act}>{known ? 'Carry on' : kept ? 'Keep this' : 'Sign in'}</T>
    </Tap>
  );
  const story = signedIn ? (total ? `${many(total, 'workout')} in your account.` : 'What you log goes into your account now.') : known ? 'You’re signed out. Your workouts are in your account, not on this phone.'
    : kept ? `${many(PHONE.workouts, 'workout')} so far, on this phone only. Lose the phone and they’re gone.` : 'No account needed. What you log stays on this phone.';
  const home = (
    <Home where={signedIn ? 'In your account.' : 'On this phone only.'} workouts={Math.min(total, PHONE.workouts)} foot={dock} right={signedIn || hidden ? <You label={signedIn ? 'Your account' : 'Sign in or start an account'} onPress={() => (signedIn ? steps.go('account') : open())} /> : undefined}>
      {note && steps.at === 'home' ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} onUndo={note.undo} undo={note.does} testID="v3-note" /> : null}
      <T kind="title">{who === 'new' && name.trim() ? `Ready when you are, ${name.trim()}.` : 'Shoulders and arms'}</T>
      <T color={look.soft}>{story}</T>
      <SetNow session={session} />
      {!signedIn && (kept || session.done) ? <Erase gone={false} what={kept ? undefined : many(session.done, 'set')} onGone={wipe} onBack={() => setNote(null)} /> : null}
    </Home>
  );

  const box = (
    <>
      <T kind="title" style={s.titled}>{known ? 'Carry on as you?' : kept ? 'Keep what’s here' : 'Sign in, or start'}</T>
      {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} /> : null}
      <Field label="Email or mobile number" hideLabel big autoFocus={typing && !known} value={text} onChange={(x) => { setText(x); setKnown(false); }} placeholder="Email or mobile number" autoCapitalize="none" autoCorrect={false} autoComplete="username" keyboardType="email-address" onSubmit={go} testID="v3-box" />
      <View style={s.said}>
        {read.fix ? <View style={s.wrap}><T kind="small">Did you mean</T><Link label={read.fix} onPress={() => setText(read.fix as string)} testID="v3-fix" /></View>
          : known ? <Link label={`Not you? Forget ${mask(EMAIL)}`} onPress={() => { setText(''); setKnown(false); setNote({ text: 'Forgotten on this phone.' }); }} testID="v3-forget" />
            : ready ? <T kind="small" color={look.act} testID="v3-said">{texted ? 'A mobile number. We’ll text you a code.' : 'An email. We’ll send a code, no password needed.'}</T>
              : read.kind === 'unsure' ? <T kind="small" color={look.soft} testID="v3-said">Keep going…</T>
                : <View style={s.wrap}>{[EMAIL, NUMBER].map((x) => <Tap key={x} label={`Use ${x}`} onPress={() => setText(x)} testID={x === EMAIL ? 'v3-offer-email' : 'v3-offer-number'} style={[s.offer, { backgroundColor: look.mist }]}><T kind="small">{x}</T></Tap>)}</View>}
      </View>
      <Btn label="Continue" disabled={!ready} onPress={go} testID="v3-go" />
      <Pair><WayBtn way="apple" shape="half" onPress={() => system.ask('apple')} /><WayBtn way="google" shape="half" onPress={() => system.ask('google')} /></Pair>
      {known ? null : <Link center label="Not now, and hide this box" onPress={() => { setHidden(true); setNote({ text: 'Hidden. It’s behind the button at the top now.', undo: () => { setHidden(false); setNote(null); } }); close(); }} testID="v3-hide" />}
    </>
  );
  const withPassword = (
    <>
      <Field label="Password" hideLabel big secureTextEntry value={password} onChange={(x) => { setPassword(x); setPassNote(null); }} placeholder="Password" autoComplete="current-password" testID="v3-password" error={!!passNote} />
      {passNote ? <T kind="small" color={look.warn}>{passNote}</T> : null}
      <Btn label="Continue" disabled={!password} onPress={() => { if (password.length >= PASSWORD_MIN) arrive('back'); else setPassNote('That email and password don’t go together. Try again, or use a code.'); }} testID="v3-password-go" />
      <Link center label="Forgotten it? Use a code" onPress={() => { setUsePass(false); code.again(); }} testID="v3-forgot" />
    </>
  );
  const stuck = help ? (
    <Rise style={[s.help, { backgroundColor: look.mist, borderRadius: look.round }]}>
      <T>{texted ? 'Texts can take a minute. If your number has changed, use your email instead.' : 'Look in junk mail for “Form code”. If you signed up with Apple and hid your email, this address won’t find it.'}</T>
      <View style={s.wrap}>
        <Btn as="raise" label={texted ? 'Use my email' : 'Text me instead'} onPress={() => { const next = texted ? EMAIL : NUMBER; setText(next); code.again(next); setHelp(false); }} testID="v3-other" />
        <Btn as="raise" label="Try Apple" onPress={() => system.ask('apple')} testID="v3-try-apple" />
      </View>
    </Rise>
  ) : <View style={s.wrap}><Link label="I didn’t get one" onPress={() => setHelp(true)} testID="v3-nocode" />{read.kind === 'email' ? <Link label="Use a password" onPress={() => setUsePass(true)} testID="v3-use-password" /> : null}</View>;

  const inside = steps.at === 'code' ? (
    <>
      <T kind="title" style={s.titled}>{usePass ? 'Your password' : 'Your six numbers'}</T>
      <View style={s.wrap}><T style={s.shrink}>{usePass ? `For ${code.sent.to}` : `On their way to ${code.sent.to}`}</T><Link label="Change" onPress={() => steps.swap('box')} testID="v3-change" /></View>
      {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} /> : null}
      {usePass ? withPassword : <><Code code={code} from={texted ? 'Messages' : 'Mail'} />{stuck}</>}
    </>
  ) : steps.at === 'name' ? (
    <>
      <T kind="title" style={s.titled}>You’re new here. What should we call you?</T>
      <Field label="First name" hideLabel big autoFocus={typing} value={name} onChange={setName} placeholder="First name" autoComplete="given-name" onSubmit={() => arrive('new')} testID="v3-name" />
      <Btn label="That’s me" disabled={!name.trim()} onPress={() => arrive('new')} testID="v3-named" />
      <Link center label="Skip this" onPress={() => { setName(''); arrive('new'); }} testID="v3-skip-name" />
    </>
  ) : steps.at === 'account' ? (
    <>
      <T kind="title" style={s.titled}>{text ? readContact(text).shown : 'Your account'}</T>
      <T>Signing out takes your workouts off this phone. They stay in your account.</T>
      <Btn as="soft" label="Sign out" onPress={() => { setWho('nobody'); setKept(false); setMoved(false); setHidden(false); setKnown(true); setName(''); setNote({ text: 'Signed out.', does: 'Undo', undo: () => { setWho(who); setNote(null); } }); close(); }} testID="v3-out" />
      {sure ? (
        <Rise style={[s.help, { backgroundColor: look.warnMist, borderRadius: look.round }]}>
          <T>The account and its {many(total, 'workout')} go for good. This phone keeps its own copy.</T>
          <Pair><Btn grow as="warn" label="Delete it" onPress={() => { setWho('nobody'); setKept(true); setMoved(false); setHidden(false); setKnown(false); setText(''); setName(''); setNote({ text: 'Account deleted. Your workouts are on this phone only.' }); close(); }} testID="v3-delete-yes" /><Btn grow as="outline" label="Keep it" onPress={() => setSure(false)} /></Pair>
        </Rise>
      ) : <Link center label="Delete my account" color={look.warn} onPress={() => setSure(true)} testID="v3-delete" />}
    </>
  ) : box;

  return (
    <View style={s.fill}>
      <View style={s.fill} aria-hidden={steps.at !== 'home'} importantForAccessibility={steps.at === 'home' ? 'auto' : 'no-hide-descendants'}>{home}</View>
      {steps.at === 'home' ? null : (
        <View style={[StyleSheet.absoluteFill, s.over]} accessibilityViewIsModal>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to Today" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: `${look.ink}40` }]} />
          <Rise key={steps.at === 'account' ? 'account' : 'box'} from={60} style={[s.panel, { backgroundColor: look.paper, borderTopLeftRadius: look.round + 8, borderTopRightRadius: look.round + 8 }]}>
            <ScrollView contentContainerStyle={[s.inside, { paddingBottom: Math.max(20, bottom) }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Tap label="Close" onPress={close} testID="v3-close" style={[s.close, { backgroundColor: look.mist }]}><Icon name="x" size={20} color={look.ink} /></Tap>
              {inside}
            </ScrollView>
          </Rise>
        </View>
      )}
      {system.sheet}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, titled: { paddingRight: 60, minHeight: 48, paddingTop: 6 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 8 },
  said: { minHeight: 48, justifyContent: 'center' }, offer: { borderRadius: 24, paddingHorizontal: 16 }, help: { padding: 18, gap: 12 },
  over: { justifyContent: 'flex-end' }, panel: { maxHeight: '90%' }, inside: { paddingHorizontal: 24, paddingTop: 12, gap: 12 }, close: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', alignSelf: 'flex-end', marginBottom: -52, zIndex: 1 },
  dock: { minHeight: 60, borderWidth: 1.5, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
