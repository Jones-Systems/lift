// 1. Standard. No Settings screen: Adjust tints every word that can be changed or removed, and it opens in place.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { COACH_LINE, countOf, kept, LEAVE, load, SIGN_IN, TODAY_NAME } from './data';
import { Arrive, Button, Glyph, Link, Page, Pick, st, TabBar, Txt, UndoFor, useForm, useSafe, useScreen, Wash } from './kit';
import { Bullets, CheckAgain, ConfirmSheet, CopyMaker, GroupThings, Membership, PlaceMark, ProgressLines, RequestLine, SignedOut, SignOut, Stays, useStage } from './parts';
import { PlanLines, Workout } from './today';

const NAME = 'Change it where you see it';
type Tab = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
type Spot = 'account' | 'rest' | 'reminder' | 'voice' | 'weight' | 'sleep' | 'talks' | 'workouts' | 'body' | 'photos';
const TABS = [{ id: 'today', name: 'Today', icon: 'house' }, { id: 'plan', name: 'Plan', icon: 'calendar-days' }, { id: 'workout', name: 'Workout', icon: 'dumbbell' }, { id: 'coach', name: 'Coach', icon: 'message-circle' }, { id: 'progress', name: 'Progress', icon: 'chart-no-axes-combined' }] as const;
const WEEK = [['Tuesday', 'Lower body, today'], ['Thursday', 'Upper body'], ['Saturday', 'Full body']] as const;
const REST = { sound: 'A short sound when rest is over', buzz: 'One buzz when rest is over', silent: 'Only the screen when rest is over' } as const;

export default function V1({ state }: { state: string }) {
  const { s } = useForm();
  const [at, setAt] = useState<'app' | 'leave' | 'after' | 'workout'>(state === 'leave' || state === 'after' ? state : 'app');
  const [tab, setTab] = useState<Tab>(state === 'photos' ? 'progress' : 'today'), [adjust, setAdjust] = useState(!['start', 'leave', 'after'].includes(state));
  const [open, setOpen] = useState<Spot | null>(state === 'changed' ? 'weight' : state === 'photos' ? 'photos' : state === 'account' ? 'account' : null), [row, setRow] = useState(0);
  // Coming back after signing out starts on a plain Today, with nothing left open.
  useEffect(() => { if (!s.signedIn) { setOpen(null); setAdjust(false); setTab('today'); } }, [s.signedIn]);
  if (at === 'after' && s.deletion) return <After onClose={() => setAt('app')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  if (at === 'leave') return <Leave onBack={() => setAt('app')} onGone={() => setAt('after')} />;
  if (at === 'workout') return <Workout onBack={() => setAt('app')} />;
  const spot = { adjust, open, toggle: (id: Spot) => { setAdjust(true); setOpen(open === id ? null : id); } };
  return (
    <View style={{ flex: 1 }}>
      <Screen key={tab} tab={tab} spot={spot} row={row} setRow={setRow} onAdjust={() => { setAdjust(true); setOpen(null); }} onLeave={() => setAt('leave')} onStart={() => setAt('workout')} />
      {adjust ? <Bar onDone={() => { setAdjust(false); setOpen(null); }} /> : null}
      <TabBar tabs={TABS} on={tab} onTab={(id) => { setTab(id); setOpen(null); }} />
    </View>
  );
}

type SpotState = { adjust: boolean; open: Spot | null; toggle: (id: Spot) => void };
function Screen({ tab, spot, row, setRow, onAdjust, onLeave, onStart }: { tab: Tab; spot: SpotState; row: number; setRow: (n: number) => void; onAdjust: () => void; onLeave: () => void; onStart: () => void }) {
  const { s, look } = useForm(), unit = s.settings.unit; useScreen(`${NAME}: ${spot.adjust ? 'adjusting ' : ''}${tab}`);
  const photos = kept(s, 'photos').length, talks = kept(s, 'coach').length, body = kept(s, 'body');
  const reminder = <View><Touch id="reminder" spot={spot}><Glyph name={s.settings.reminders ? 'bell' : 'bell-off'} size={18} tone={look.soft} /><Txt as="small" style={{ flexShrink: 1 }}>{s.settings.reminders ? `Reminder at ${s.settings.remindAt}, training days` : 'No reminders'}</Txt></Touch>
    <Under id="reminder" spot={spot}><Pick setting="reminders" />{s.settings.reminders ? <Pick setting="remindAt" /> : null}<UndoFor keys={['reminders', 'remindAt']} /></Under></View>;
  return (
    <Page foot={(tab === 'today' || tab === 'workout') && !spot.adjust && !spot.open ? <Button testID="start" label="Start" onPress={onStart} /> : undefined}>
      <View style={[st.between, { minHeight: 48, marginBottom: 6 }]}>
        <Touch id="account" spot={spot} always><Glyph name="user-round" size={20} tone={look.deep} /><Txt as="smallStrong" tone={look.deep}>You</Txt></Touch>
        {spot.adjust ? <Txt as="small" tone={look.soft}>Tap anything tinted</Txt> : <Link testID="adjust" label="Adjust" icon="settings-2" onPress={onAdjust} style={{ marginRight: -10 }} />}
      </View>
      <Under id="account" spot={spot}>
        <Txt as="strong">{SIGN_IN.apple.by}</Txt><CopyMaker quiet makeLabel="Take a copy of my data" /><SignOut />
        <Link testID="leave" label="Delete my account" icon="trash-2" onPress={onLeave} tone={look.alert} style={{ marginLeft: -10 }} />
      </Under>
      {tab === 'today' ? <View style={{ gap: 14 }}>
        <View><Txt as="small" tone={look.soft}>{TODAY_NAME}</Txt><Txt as="title">Lower body</Txt></View>
        {reminder}
        <View><Touch id="voice" spot={spot} wide><Wash on={s.settings.voice} style={{ flex: 1 }}><Txt>{COACH_LINE[s.settings.voice](unit)}</Txt></Wash></Touch>
          <Under id="voice" spot={spot}><Txt as="smallStrong">How should Coach talk?</Txt><Pick setting="voice" /><UndoFor keys={['voice']} /></Under></View>
        <PlanLines weight={(l, i) => <Touch id="weight" spot={spot} onTouch={() => setRow(i)} same={row === i}><Wash on={unit}><Txt as="head" style={st.tabular}>{load(l.kg ?? 0, unit)}</Txt></Wash></Touch>}
          under={(i) => (i === row ? <Under id="weight" spot={spot}><Pick setting="unit" /><UndoFor keys={['unit']} words={unit === 'kg' ? 'Kilos everywhere now' : 'Pounds everywhere now'} /><Txt as="small" tone={look.soft}>Only how weights are shown. Your past workouts aren’t rewritten.</Txt></Under> : null)} />
        <View><Touch id="sleep" spot={spot}><Glyph name="heart" size={18} tone={look.soft} /><Txt as="small">{kept(s, 'health').length ? '6 h 50 min of sleep, from Apple Health' : 'No Health readings'}</Txt></Touch>
          <Under id="sleep" spot={spot}><PlaceMark group="health" /><Txt as="smallStrong">May Coach use these?</Txt><Pick setting="coachHealth" /><UndoFor keys={['coachHealth']} /><GroupThings group="health" /></Under></View>
      </View> : null}
      {tab === 'plan' ? <View style={{ gap: 14 }}><Txt as="title">Plan</Txt>{reminder}{WEEK.map(([day, what]) => <View key={day} style={{ minHeight: 48 }}><Txt as="strong">{day}</Txt><Txt as="small" tone={look.soft}>{what}</Txt></View>)}</View> : null}
      {tab === 'workout' ? <View style={{ gap: 14 }}><View><Txt as="small" tone={look.soft}>Ready when you are</Txt><Txt as="title">Lower body</Txt></View>
        <View><Touch id="rest" spot={spot}><Glyph name={s.settings.rest === 'sound' ? 'volume-2' : s.settings.rest === 'buzz' ? 'vibrate' : 'volume-x'} size={18} tone={look.soft} /><Txt as="small" style={{ flexShrink: 1 }}>{REST[s.settings.rest]}</Txt></Touch>
          <Under id="rest" spot={spot}><Pick setting="rest" /><UndoFor keys={['rest']} /></Under></View><PlanLines /></View> : null}
      {tab === 'coach' ? <View style={{ gap: 14 }}>
        <Txt as="title">Coach</Txt>
        <View><Touch id="voice" spot={spot} wide><Wash on={s.settings.voice} style={{ flex: 1 }}><Txt>{COACH_LINE[s.settings.voice](unit)}</Txt></Wash></Touch>
          <Under id="voice" spot={spot}><Txt as="smallStrong">How should Coach talk?</Txt><Pick setting="voice" /><UndoFor keys={['voice']} /></Under></View>
        <View><Touch id="talks" spot={spot}><Txt as="strong">{talks ? `${countOf(talks, 'coach')} so far` : 'No saved conversations'}</Txt></Touch>
          <Under id="talks" spot={spot}><PlaceMark group="coach" /><GroupThings group="coach" /></Under></View>
        {spot.open === 'talks' ? null : kept(s, 'coach').slice(0, 4).map((c) => <View key={c.id}><Txt as="smallStrong">{c.title}</Txt><Txt as="small" tone={look.soft}>{c.date}</Txt></View>)}
      </View> : null}
      {tab === 'progress' ? <View style={{ gap: 18 }}>
        <Txt as="title">Progress</Txt>
        <View><Touch id="workouts" spot={spot}><Txt as="number">{kept(s, 'workouts').length}</Txt><Txt>workouts since September</Txt></Touch><Under id="workouts" spot={spot}><PlaceMark group="workouts" /><GroupThings group="workouts" /></Under></View>
        <View><Touch id="photos" spot={spot}><Txt as="strong">{photos ? `${photos} photos, newest December 5` : 'No photos'}</Txt></Touch><Under id="photos" spot={spot}><PlaceMark group="photos" /><GroupThings group="photos" /></Under></View>
        <View><Touch id="body" spot={spot}><Txt as="strong">{body.length ? s.settings.cover ? 'Body measurements, covered' : `${body[0].title} ${body[0].detail(unit)}, ${body[0].date.split(', ')[1]}` : 'No body measurements'}</Txt></Touch><Under id="body" spot={spot}><PlaceMark group="body" /><Txt as="smallStrong">Body numbers on screen</Txt><Pick setting="cover" /><UndoFor keys={['cover']} /><GroupThings group="body" /></Under></View>
      </View> : null}
    </Page>
  );
}
/** Plain words until Adjust is on, then tinted and tappable. */
function Touch({ id, spot, children, wide, always, onTouch, same = true }: { id: Spot; spot: SpotState; children: ReactNode; wide?: boolean; always?: boolean; onTouch?: () => void; same?: boolean }) {
  const { look } = useForm(), live = spot.adjust || always, on = spot.open === id && same;
  return <Pressable testID={`spot-${id}`} disabled={!live} accessibilityRole={live ? 'button' : undefined} accessibilityHint={live ? 'Opens what you can change here' : undefined} accessibilityState={live ? { expanded: on } : undefined}
    onPress={() => { onTouch?.(); if (spot.open === id && !same) return; spot.toggle(id); }}
    style={({ pressed }) => [st.row, { minHeight: 48, alignSelf: wide ? 'stretch' : 'flex-start', maxWidth: '100%', borderRadius: look.small, flexShrink: always ? 0 : 1 }, spot.adjust && { backgroundColor: on ? look.wash : look.quiet, paddingHorizontal: 12, paddingVertical: 8 }, pressed && { opacity: 0.7 }]}>{children}</Pressable>;
}
function Under({ id, spot, children }: { id: Spot; spot: SpotState; children: ReactNode }) {
  return spot.open === id ? <Arrive style={{ gap: 12, paddingTop: 12, paddingBottom: 14 }}>{children}</Arrive> : null;
}
function Bar({ onDone }: { onDone: () => void }) {
  const { look } = useForm();
  return <View style={{ backgroundColor: look.lifted, paddingHorizontal: look.edge, paddingTop: 12, gap: 8 }}>
    <View style={st.between}><Txt as="smallStrong">Text size, everywhere</Txt><Link testID="adjust-done" label="Done" icon="check" onPress={onDone} style={{ marginRight: -10 }} /></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -look.edge }} contentContainerStyle={{ paddingHorizontal: look.edge }}><Pick setting="text" flat /></ScrollView><UndoFor keys={['text']} /></View>;
}

/* One calm page: everything there is to know, then one button. */
function Leave({ onBack, onGone }: { onBack: () => void; onGone: () => void }) {
  const { act, look } = useForm(), [sure, setSure] = useState(false); useScreen(`${NAME}: delete account`);
  return (
    <View style={{ flex: 1 }}>
      <Page back="Today" onBack={onBack} foot={<Button testID="delete" kind="alert" label="Delete my account" onPress={() => setSure(true)} />}>
        <View style={{ gap: 20 }}>
          <View style={{ gap: 8 }}><Txt as="title">Delete your account</Txt><Txt>{LEAVE.final}</Txt></View>
          <View style={{ gap: 8 }}><Txt as="head">Deleted</Txt><Bullets lines={LEAVE.goes} /></View>
          <View style={{ gap: 8 }}><Txt as="head">Your membership</Txt><Membership /></View>
          <View style={{ gap: 8 }}><Txt as="head">What stays</Txt><Stays /></View>
          <View style={{ gap: 8 }}><Txt as="head">If you want a copy</Txt><Txt tone={look.soft}>Make it before you delete. Afterwards there is nothing left to copy.</Txt><CopyMaker quiet /></View>
        </View>
      </Page>
      {sure ? <ConfirmSheet method="apple" onClose={() => setSure(false)} onDone={() => { act({ do: 'delete' }); onGone(); }} /> : null}
    </View>
  );
}
function After({ onClose }: { onClose: () => void }) {
  const { title, body } = useStage(), safe = useSafe(); useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ gap: 18, paddingTop: 16, paddingBottom: safe.bottom }}><View style={{ gap: 8 }}><Txt as="title">{title}</Txt><Txt>{body}</Txt></View><ProgressLines /><Membership /><RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
