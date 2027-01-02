// When things go wrong, said where it happens. The first answer is always the same: what was logged is still here.
import { Component, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { sayDay } from '../../core/dates';
import { allDone, countSets, doneMoves, nameOf, plural } from '../../core/facts';
import { useForm } from '../../core/store';
import type { DoneMove, State } from '../../core/types';
import { Button, Chip, Chips, Field, Icon, Note, Page, Row, Rows, Section, SetLines, Stack, Tap, Toggle, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { TextScaleOverride } from '../../../variants/a/theme';
import { useSpot } from '../../place';
import { accountOf, sendAll, useAccount, waiting } from './facts';
import { ReportRow, useReport } from '../../report/in-place/start';
import { Calm, Questions, SheetPage } from './parts';
import { sizes } from './tokens';

/* ---------------- the line at the foot of every screen ---------------- */

const quiet = ['signed-out', 'deleted', 'old-version', 'broken'];
/** How much room the line takes. Nothing while all is well. */
export function troubleRoom(s: State, scale: number): number {
  const a = accountOf(s), on = s.nav.covers.at(-1)?.name; return (a.offline || a.failed || a.old === 'now') && !(on && quiet.includes(on)) ? Math.round(sizes.line.height * Math.min(scale, 1.3)) : 0;
}
/** One line, in the same place on every screen and in a workout. It never covers a button. */
export function TroubleLine({ height }: { height: number }) {
  const { s, go } = useForm(), styles = useStyles(), { scale, roomy } = useLook(), a = accountOf(s), { sets } = waiting(s), old = a.old === 'now' && !a.offline;
  const n = plural(sets, 'set'), [words, less] = a.offline ? (sets ? [`No internet. ${n} kept on this phone`, `No internet. ${n} kept`] : ['No internet. You can keep logging', 'No internet. Keep logging']) : old ? ['Update Form to send your sets', 'Update to send sets'] : [`${n} not sent yet, kept on this phone`, `${n} not sent yet`];
  return <Tap testID="trouble-line" label={`${words}. See more`} onPress={() => go(old ? 'old-version' : 'waiting')} style={[styles.line, { height }]}><Icon name={a.offline ? 'wifi-off' : old ? 'refresh-cw' : 'circle-alert'} tone={a.offline ? 'ink' : 'care'} box={size.iconSmall} /><TextScaleOverride fontScale={Math.min(scale, 1.2)}><Txt role="meta" tone={a.offline ? 'ink' : 'care'} numberOfLines={1}>{roomy ? less : words}</Txt></TextScaleOverride></Tap>;
}

/* ---------------- where the sets are ---------------- */

/** Says plainly where someone's workouts are. */
export function Kept() {
  const { s, go } = useForm(), [a] = useAccount(), { sets } = waiting(s), all = s.sessions.length;
  if (sets) return <Rows><Row icon={a.offline ? 'wifi-off' : 'circle-alert'} testID="kept" tone={a.failed ? 'care' : undefined} title={`${plural(sets, 'set')} only on this phone`} sub={a.offline ? 'They go to your account when you’re back online' : 'Sending didn’t work. Tap to try again'} onPress={() => go('waiting')} /></Rows>;
  if (a.offline) return <Rows><Row icon="wifi-off" testID="kept" title="No internet" sub="Workouts still work. New sets stay on this phone" onPress={() => go('waiting')} /></Rows>;
  return <Rows><Row icon={a.way ? 'check' : 'info'} testID="kept" title={!all ? 'No workouts yet' : a.way ? 'Everything is saved' : 'Saved on this phone only'} sub={!all ? 'Your first one will be saved by itself' : a.way ? `${plural(all, 'workout')} in your account` : 'Sign in to keep them if you lose it'} onPress={a.way || !all ? undefined : () => go('account')} /></Rows>;
}
const Log = ({ title, moves }: { title: string; moves: readonly DoneMove[] }) => { const styles = useStyles(); return <View style={styles.log}><Txt role="meta" tone="soft">{title}</Txt>{moves.map((m, i) => <Stack key={`${m.id}-${i}`} gap="s4"><Txt role="bodyStrong">{nameOf(m.id)}</Txt><SetLines id={m.id} sets={m.sets} /></Stack>)}</View>; };
export function Waiting() {
  const { s, set, back, say } = useForm(), [a] = useAccount(), { sessions, live, sets } = waiting(s);
  const send = () => { back(); set(sendAll); say(sets ? `${a.offline ? 'Back online. ' : ''}${plural(sets, 'set')} sent to your account.` : 'You’re back online.'); };
  return <SheetPage testID="waiting" footer={a.offline || sets ? <Button kind="quiet" icon="rotate-cw" testID="send" label="Try again now" onPress={send} /> : undefined}>
    <Txt>{a.offline ? 'There is no internet here. Keep going: workouts, weights and rest all work without it. Coach and your group wait until you’re back.' : sets ? 'We couldn’t send these to your account. They are safe on this phone, and Form keeps trying.' : 'Everything you logged is in your account.'}</Txt>
    {sets ? <Rows>{live.length && s.live ? <Log title={`${s.live.name}, ${allDone(s.live) ? 'every set done' : 'still open'}`} moves={live} /> : null}{sessions.map((x) => <Log key={x.id} title={`${x.name}, ${sayDay(x.date).toLowerCase() === 'today' ? 'today' : sayDay(x.date)}`} moves={x.moves} />)}</Rows> : null}
  </SheetPage>;
}

/* ---------------- something isn't working ---------------- */

export function Trouble() {
  const { s, go } = useForm(), report = useReport();
  return <Page testID="trouble" title="Something isn’t working">
    <Section title="Are my workouts safe?"><Kept /></Section>
    <Section title="What is wrong?"><Questions list={[
      { id: 'number', q: 'A number I logged is wrong', a: s.live ? 'In the open workout, tap the set you just logged while you rest. You can change its reps and weight.' : 'Open the workout in Progress to see every set.', action: s.live ? 'Back to the workout' : 'Past workouts', onAction: () => go(s.live ? 'workout' : 'progress') },
      { id: 'stuck', q: 'Form is slow or stuck', a: 'Close Form and open it again. An open workout comes back at the same set.' },
      { id: 'camera', q: 'The camera won’t start', a: 'Your phone may have it turned off for Form.', action: 'Check the camera', onAction: () => go('ask-camera') },
      { id: 'reminders', q: 'I don’t get reminders', a: 'Two things must be on: the reminder itself, and notifications on your phone.', action: 'Check notifications', onAction: () => go('ask-alerts') },
      { id: 'paid', q: 'I paid, but Plus isn’t on', a: 'We can ask Apple what you have bought.', action: 'Find my membership', onAction: () => go('restore') },
    ]} /></Section>
    {report ? <Rows><ReportRow from="elsewhere" sub="Go to the page and point at it" /></Rows> : null}
    <Button kind="quiet" icon="mail" testID="to-tell" label="Tell us what happened" onPress={() => go('tell-us', { about: 'broken' })} />
  </Page>;
}

/* ---------------- telling us ---------------- */

const topics = [['broken', 'Something broke'], ['confusing', 'Something is confusing'], ['idea', 'An idea']] as const;
export function TellUs({ p }: { p: Readonly<Record<string, string>> }) {
  const { back, say } = useForm(), [a, keep] = useAccount(), [topic, setTopic] = useState(p.about || 'broken'), [words, setWords] = useState(a.note ?? ''), [facts, setFacts] = useState(true);
  const send = () => { back(); if (a.offline) { keep({ note: words.trim() }); say('Kept on this phone. We send it when you’re back online.'); } else { keep({ note: null }); say('Sent. Thank you for telling us. (Sample)'); } };
  return <SheetPage testID="tell-us" footer={<Button testID="tell-send" label={a.offline ? 'Send when I’m back online' : 'Send'} disabled={!words.trim()} onPress={send} />}>
    <Chips label="What is it about?">{topics.map(([id, label]) => <Chip key={id} role="radio" testID={`topic-${id}`} label={label} on={topic === id} onPress={() => setTopic(id)} />)}</Chips>
    <Field label={topic === 'idea' ? 'What would you like?' : 'What happened?'} testID="tell-words" multiline value={words} onChangeText={setWords} placeholder={topic === 'idea' ? 'I wish Form could…' : 'I tapped… and then…'} />
    <Rows><Toggle testID="tell-facts" title="Add details about the app" sub={facts ? 'Sends: version 1.0, iPhone, the screen you were on. Never your workouts or health.' : 'Only your words are sent'} on={facts} onChange={setFacts} /></Rows>
    <Txt role="meta" tone="soft">In pain or unwell? Don’t wait for us. Help has a page on when to get medical care.</Txt></SheetPage>;
}

/* ---------------- an old version, and something broken ---------------- */

export function OldVersion() {
  const { s, back, set, say } = useForm(), [a, keep] = useAccount(), styles = useStyles(), { top, bottom } = useSpot(), must = a.old === 'now', { sets } = waiting(s);
  return <View testID="old-version" style={styles.cover}><ScrollView contentContainerStyle={[styles.coverIn, { paddingTop: top + space.s48, paddingBottom: bottom + space.s24 }]}>
    <Stack gap="s16"><Txt role="display" accessibilityRole="header">{must ? 'Time to update Form' : 'A newer Form is ready'}</Txt><Txt>{must ? 'This version is too old to send your workouts. It can still run them.' : 'This one still works. Update when it suits you.'}</Txt>
      <Note icon="check" title="Your workouts are safe">{sets ? `${plural(sets, 'set')} waiting on this phone. They go to your account after the update.` : 'Updating keeps your plan and everything you logged.'}</Note></Stack>
    <Stack gap="s8"><Button testID="update" label="Update" onPress={() => { back(); set(sendAll); keep({ old: 'no' }); say('Form is up to date. (Sample)'); }} /><Button kind="quiet" testID="later" label={s.live ? 'Back to my workout' : 'Later'} onPress={back} /></Stack></ScrollView></View>;
}
/** What a screen shows when it stops working. */
export function Broken({ again }: { again?: () => void }) {
  const { s, home, go } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), done = s.live ? countSets(doneMoves(s.live)) : 0;
  return <View testID="broken" style={styles.cover}><ScrollView contentContainerStyle={[styles.coverIn, { paddingTop: top + space.s48, paddingBottom: bottom + space.s24 }]}>
    <Stack gap="s16"><Txt role="display" accessibilityRole="header">This screen stopped working</Txt><Txt>It’s our mistake, not something you did.</Txt>
      <Note icon="check" title={s.live ? 'Your workout is still open' : 'Your workouts are safe'}>{s.live ? `${done ? `${plural(done, 'set')} logged so far. ` : ''}You can go right back to it.` : 'Nothing you logged is lost.'}</Note></Stack>
    <Stack gap="s8"><Button testID="broken-again" label={s.live ? 'Back to my workout' : 'Open it again'} onPress={() => { if (again) again(); else if (s.live) go('workout'); else home('today'); }} /><Button kind="quiet" label="Go to Today" onPress={() => home('today')} /><Button kind="plain" label="Tell us what happened" onPress={() => go('tell-us', { about: 'broken' })} /></Stack></ScrollView></View>;
}
/** Around every screen. One that fails shows `Broken`; the rest of the app and the open workout carry on. */
export class Catch extends Component<{ children: ReactNode }, { broke: boolean; tries: number }> {
  state = { broke: false, tries: 0 };
  static getDerivedStateFromError() { return { broke: true }; }
  render() { return this.state.broke ? <Broken again={() => this.setState(({ tries }) => ({ broke: false, tries: tries + 1 }))} /> : this.props.children; }
}
const useStyles = makeStyles(({ c }) => ({
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8, paddingHorizontal: space.s16, backgroundColor: c.quiet, borderTopWidth: size.line, borderTopColor: c.line },
  cover: { flex: 1, backgroundColor: c.page }, coverIn: { flexGrow: 1, paddingHorizontal: size.gutter, justifyContent: 'space-between', gap: space.s32 }, log: { padding: space.s16, gap: space.s12 },
}));
