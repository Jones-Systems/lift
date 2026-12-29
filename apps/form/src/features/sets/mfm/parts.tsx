// Moments several versions need, in plain words: stopping the plan, ending a place kindly, starting when you already pay,
// getting Form for the first time, and giving a place back. A version that has its own idea of one of these draws its own.
import { useState } from 'react';
import { View } from 'react-native';
import { Btn, Changed, Choices, css, Enter, Field, Link, Points, Private, T, useLand, useSkin } from './kit';
import { addDays, closes, day, INVITE_DAYS, money, NOTICE_DAYS, PRICE, PRIVATE_GUEST, REMINDERS, RENEWS, THEIR_OWN_ENDS, THEY_KEEP, useFamily, YOU, YOU_KEEP, type Person } from './model';
import { share, u } from './tokens';

/* ---------- for the one who pays ---------- */

/** The price, with the date it renews. Once the plan is stopped, the date it ends is said by StopPlan just below. */
export function PriceLine({ lead = '' }: { lead?: string }) {
  const { s } = useFamily();
  return <T tone="soft">{`${lead}${money(PRICE.family)} a year, example price.${s.plan === 'stopping' ? '' : ` Renews ${day(RENEWS)}.`}`}</T>;
}
/** A way back that lasts after Undo has gone. While Undo shows it stays away, so there is one button for one thing. */
export function KeepPlace({ p, label = `Keep ${p.name}’s place` }: { p: Person; label?: string }) {
  const { s, act } = useFamily();
  return s.undo?.at === p.id ? null : <Btn testID={`mfm-keep-${p.id}`} kind="quiet" label={label} onPress={() => act({ type: 'restore', id: p.id })} />;
}

/** Always in sight on the plan's own page, never behind a menu. It opens in place and says what everyone is told, and when. */
export function StopPlan({ open: first = false }: { open?: boolean }) {
  const { s, act } = useFamily(), [open, setOpen] = useState(first && s.plan === 'family'), ref = useLand(first), others = s.people.filter((p) => p.status === 'joined' || p.status === 'held' || p.status === 'ending');
  const names = others.map((p) => p.name).join(others.length > 2 ? ', ' : ' and ');
  if (s.plan === 'stopping') return (
    <Enter style={[css.tight, { paddingTop: u(2) }]}>
      <T role="strong">{`The plan ends ${day(RENEWS)}`}</T>
      <T tone="soft">{`${names ? `${names} heard today, and will hear` : 'Anyone who joins hears'} again on ${day(REMINDERS[0])} and ${day(REMINDERS[1])}. Until then nothing changes.`}</T>
      <Changed at="plan" />
      {s.undo?.at === 'plan' ? null : <Btn testID="mfm-keep-plan" kind="quiet" label="Keep the plan going" onPress={() => act({ type: 'keep' })} />}
    </Enter>
  );
  return (
    <View ref={ref}>
      <Link testID="mfm-stop" label="Stop the family plan" expanded={open} onPress={() => setOpen(!open)} style={css.start} />
      {open ? (
        <Enter style={css.stack}>
          <Points icon="calendar" items={[`It’s paid until ${day(RENEWS)}. Everyone keeps their place until then.`, `${names || 'Anyone who joins'} ${others.length > 1 ? 'are' : 'is'} told today, then on ${day(REMINDERS[0])} and ${day(REMINDERS[1])}.`, 'After that, each can take their own membership or use Form free. Nobody’s history is lost.']} />
          <Btn testID="mfm-stop-yes" label={`Stop it on ${day(RENEWS)}`} onPress={() => { act({ type: 'stop' }); setOpen(false); }} />
          <T role="small" tone="soft">Apple asks you to confirm this. You can turn it back on until that day.</T>
        </Enter>
      ) : null}
    </View>
  );
}
export const farewell = (name: string, until: Date) => `Hi ${name}, I’m changing who’s on our Form plan. You have your place until ${day(until)}. Everything you’ve done stays yours.`;
/** Ending someone's place: a month's notice, words you can change, and what they keep. */
export function EndPlace({ p, open: first = false }: { p: Person; open?: boolean }) {
  const { s, act } = useFamily(), until = addDays(s.now, NOTICE_DAYS), [open, setOpen] = useState(first), [words, setWords] = useState(farewell(p.name, until)), ref = useLand(first);
  return (
    <View ref={ref}>
      <Link testID={`mfm-end-${p.id}`} label={`End ${p.name}’s place`} expanded={open} onPress={() => setOpen(!open)} style={css.start} />
      {open ? (
        <Enter style={css.stack}>
          <T>{`${p.name} keeps the place ${NOTICE_DAYS} more days, until ${day(until)}. ${THEY_KEEP}`}</T>
          <Field label={`What ${p.name} reads`} value={words} onChange={setWords} lines={4} testID="mfm-farewell" />
          <Btn testID={`mfm-end-${p.id}-yes`} label="Send and end the place" onPress={() => { act({ type: 'remove', id: p.id }); setOpen(false); }} />
        </Enter>
      ) : null}
    </View>
  );
}

/* ---------- for the one who was asked ---------- */

/** The message as it lands, before Form is on the phone. */
export function Bubble({ text, onOpen, label = 'Open the link' }: { text: string; onOpen: () => void; label?: string }) {
  const k = useSkin();
  return (
    <View style={css.stack}>
      <View style={{ alignSelf: 'flex-start', maxWidth: share.bubble, backgroundColor: k.tint, borderRadius: k.radius, borderBottomLeftRadius: u(1.5), padding: u(4) }}><T>{text}</T></View>
      <Btn testID="mfm-open-link" kind="quiet" label={label} icon="external-link" onPress={onOpen} />
    </View>
  );
}
/** The one step only Apple can do. In the sample it says where it would lead. */
export function ToApple({ label = 'Open Apple’s page' }: { label?: string }) {
  const [open, setOpen] = useState(false);
  return <View><Link testID="mfm-to-apple" label={label} icon="external-link" onPress={() => setOpen(!open)} style={css.start} />{open ? <T role="small" tone="soft">Apple’s own settings open here. Nothing changes until you choose it there.</T> : null}</View>;
}
/** For someone who already pays: now, or when their own runs out. Form can't stop their payment, and says so. */
export function WhenToStart({ value, onChange }: { value: 'later' | 'now'; onChange: (v: 'later' | 'now') => void }) {
  return (
    <View style={css.tight}>
      <T role="strong">{`You already pay for Form, until ${day(THEIR_OWN_ENDS)}.`}</T>
      <Choices testID="mfm-when" label="When to start" value={value} onChange={onChange} options={[
        { value: 'later', label: `Start ${day(THEIR_OWN_ENDS)}`, detail: 'Use what you paid for. The place is kept for you.' },
        { value: 'now', label: 'Start today', detail: 'Your own keeps running until that date too.' }]} />
      <T role="small" tone="soft">Either way, turn off your own renewal so you don’t pay twice. Only you can do that, with Apple. We’ll open the right page.</T>
    </View>
  );
}
export const answerBy = (p: Person) => `Open until ${day(closes(p))}. If you do nothing it closes by itself after ${INVITE_DAYS} days, with no reminders.`;
/** Never used Form: what happens after yes. */
export function GetForm({ onDone }: { onDone: () => void }) {
  return (
    <Enter style={css.stack}>
      <T role="title">Three small steps</T>
      <Points icon="arrow-right" items={['Get Form from the App Store. It’s free.', 'Make your own account. Only you can open it.', `${YOU}’s place is already there. No card, no code.`]} />
      <Btn testID="mfm-get-form" label="Get Form" onPress={onDone} />
      <Private text={PRIVATE_GUEST} />
    </Enter>
  );
}
/** Leaving by yourself. The one who pays learns only that the place is free. */
export function GiveBack({ p, open: first = false, onDone }: { p: Person; open?: boolean; onDone?: () => void }) {
  const { act } = useFamily(), [open, setOpen] = useState(first);
  return (
    <View>
      <Link testID="mfm-leave" label="Give the place back" expanded={open} onPress={() => setOpen(!open)} style={css.start} />
      {open ? (
        <Enter style={css.stack}>
          <T>{`${YOU_KEEP} ${YOU} sees that the place is free, and no reason.`}</T>
          <Btn testID="mfm-leave-yes" label="Give it back today" onPress={() => { act({ type: 'leave', id: p.id }); onDone?.(); }} />
          <Link label="Keep my place" onPress={() => setOpen(false)} style={css.self} />
        </Enter>
      ) : null}
    </View>
  );
}
/** After leaving, saying no, or the plan ending. */
export function OnYourOwn({ title, text = YOU_KEEP }: { title: string; text?: string }) {
  const [own, setOwn] = useState(false);
  return (
    <Enter style={css.stack}>
      <T role="title">{title}</T><T>{text}</T>
      <Btn testID="mfm-own" kind="quiet" label={own ? 'Membership opens here' : 'See a membership of your own'} onPress={() => setOwn(true)} />
      {own ? <T role="small" tone="soft">{`${money(PRICE.single)} a year, example price. Your choice, whenever you like.`}</T> : null}
    </Enter>
  );
}
/** What a member reads the day the plan is stopped. */
export function Ending({ title = `${YOU}’s plan ends ${day(RENEWS)}` }: { title?: string }) {
  return (
    <View testID="mfm-told" style={css.tight}>
      <T role="head">{title}</T>
      <T>{`You have your place until then. We’ll remind you on ${day(REMINDERS[0])} and ${day(REMINDERS[1])}, so it’s never a surprise.`}</T>
      <T tone="soft">{YOU_KEEP}</T>
    </View>
  );
}
