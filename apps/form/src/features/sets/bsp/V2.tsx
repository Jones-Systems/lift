// 2. Standard: one body that remembers. Every spot, old or new, is a mark on the same person, and dragging through the weeks
// shows marks grow, fade and settle. Learned from maps: pins, a place that opens where it is, and a slider for time.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PointBody } from './body/PointBody';
import type { Mark } from './body/types';
import { countLevels, dateOf, newSpot, NOT_A_CAUSE, placeOf, sameDaysLine, TODAY } from './model';
import { DaySheet, Elsewhere, feelOptions, Kept, OnePage, PlaceWords, Private, SignPick, SpotSheet, spotOf, stopOptions, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Choices, Gap, Go, IconBtn, Row, Screen, Scrub, Sheet, Txt, useEnv, useStore, type Tab } from './ui';

const BACK_QUIET = 4;
const CREDIT = '3D body: Human Base Meshes, Blender Studio, CC0 1.0. Muscle map: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International, adapted.';
export function V2({ start, show }: VersionProps) {
  const { calm, roomy } = useEnv(), store = useStore((d) => { if (start === 'empty') d.spots = []; }), nav = useNav(start === 'summary' ? 'page' : 'home', show), [tab, setTab] = useState<Tab>('progress');
  const [day, setDay] = useState(TODAY), [view, setView] = useState<'front' | 'back'>(start === 'later' ? 'back' : 'front'), [sel, setSel] = useState<string | null>(start === 'story' ? 'knee' : start === 'later' ? 'back' : null), [draft, setDraft] = useState<{ place: string; step: 'signs' | 'feel' | 'stops'; feel?: string } | null>(start === 'new' ? { place: 'elbowR', step: 'signs' } : null);
  const [list, setList] = useState(false), [edit, setEdit] = useState(false), [oneDay, setOneDay] = useState<number | null>(null), signs = useSigns(store, 'body', () => setDraft(null), start === 'warning' ? 'severe' : null), [high, setHigh] = useState(0);
  const { spots } = store.data, spot = sel ? spotOf(store, sel) : undefined, past = day < TODAY;
  const marks = useMemo<Mark[]>(() => [
    ...spots.flatMap((x): Mark[] => {
      if (x.kind === 'always') return [{ id: x.id, place: x.place, tone: 'always', size: 0.05, label: sel === x.id || !sel ? 'Operation' : undefined }];
      if (x.id === 'back') return [{ id: x.id, place: x.place, tone: day >= BACK_QUIET && x.kind === 'settled' ? 'settled' : 'now', size: day >= BACK_QUIET ? 0.3 : 0.6 - day * 0.08, label: day >= BACK_QUIET && x.kind === 'settled' ? 'Quiet' : 'Lower back' }];
      if (day < x.from) return []; const c = countLevels(x.days, day - 6, day); return [{ id: x.id, place: x.place, tone: x.kind === 'settled' ? 'settled' : 'now', size: c.of ? 0.12 + 0.88 * ((c.noticed + c.inWay) / (2 * c.of)) : 0.4, label: x.name }];
    }), ...(draft ? [{ id: 'draft', place: draft.place, tone: 'now' as const, size: 0.5, label: placeOf(draft.place).name }] : []),
  ], [spots, day, sel, draft]);
  const touch = (place: string) => { setSel(null); setList(false); setDay(TODAY); setView(placeOf(place).view); if (place === 'chest') signs.ask('chest'); else setDraft({ place, step: 'signs' }); };
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back="Your body" onBack={() => nav.home('home')} />;
  if (tab !== 'progress') return <Elsewhere tab={tab} onTab={setTab} link="Your body, three weeks" onLink={() => setTab('progress')} />;
  const backs = marks.filter((m) => placeOf(m.place).view === 'back').length, fronts = marks.length - backs, others = view === 'front' ? backs : fronts, w = spot?.days.length ? countLevels(spot.days, day - 6, day) : null;
  return (
    <Screen tab={tab} onTab={setTab} scroll={false} pad={false} testID="v2-home" over={
      draft ? <Sheet title={placeOf(draft.place).name} onClose={() => setDraft(null)} testID="v2-draft">
        {draft.step === 'signs' ? <SignPick compact title="First, any of these?" onSign={signs.ask} onNone={() => setDraft({ ...draft, step: 'feel' })} /> : draft.step === 'feel' ? <><Txt kind="lead">It…</Txt><Gap h={3} /><Choices options={feelOptions} onPick={(feel) => setDraft({ ...draft, step: 'stops', feel })} testID="v2-feel" /></>
          : <><Txt kind="lead">It {draft.feel} and gets in the way of…</Txt><Gap h={3} /><Choices options={stopOptions} testID="v2-stops" onPick={(stops) => { const id = `new-${draft.place}`; store.act('body', `${placeOf(draft.place).name} noted`, (d) => { d.spots = d.spots.filter((x) => x.id !== id); d.spots.push(newSpot(id, draft.place, draft.feel ?? 'aches', stops)); }); setDraft(null); setSel(id); }} /></>}
      </Sheet> : list ? <Sheet title="Where is it?" onClose={() => setList(false)}><PlaceWords onPick={touch} /><Gap h={5} /><Txt kind="small" tone="soft">{CREDIT}</Txt></Sheet>
        : edit && sel ? <SpotSheet store={store} id={sel} at="body" onClose={() => setEdit(false)} /> : oneDay !== null ? <DaySheet store={store} day={oneDay} at="body" onClose={() => setOneDay(null)} /> : null}>
      <View style={s.stage} onLayout={(e) => setHigh(e.nativeEvent.layout.height)}>
        {high ? <PointBody skin="standard" marks={marks} view={view} near={draft?.place ?? spot?.place ?? null} top={sp(roomy ? 24 : 17)} bottom={sp(2)} calm={calm} label="A 3D person, front and back. Tap a place to note it. Use Choose from a list for words instead." onPlace={touch} onMark={(id) => { if (id !== 'draft') setSel(sel === id ? null : id); }} onView={setView} /> : null}
        <View style={s.head} pointerEvents="box-none"><View style={s.fill} pointerEvents="none">{sel || draft ? null : <><Txt kind="title">Your body</Txt><Txt tone="soft">{spots.length ? 'Touch a place to note it.' : 'Nothing noted. Touch a place if something’s sore.'}</Txt></>}</View>{sel || past ? <IconBtn icon="x" filled label="Show everything" onPress={() => { setSel(null); setDay(TODAY); }} testID="v2-all" /> : null}</View>
        {sel ? null : <View style={s.tools} pointerEvents="box-none"><Btn tone="quiet" icon="rotate-cw" label={`${view === 'front' ? 'Back' : 'Front'}${others && !sel ? ` · ${others}` : ''}`} onPress={() => { setSel(null); setView(view === 'front' ? 'back' : 'front'); }} testID="v2-turn" style={s.tool} /><Btn tone="quiet" icon="list" label="List" onPress={() => setList(true)} testID="v2-list" style={s.tool} /></View>}
      </View>
      <View style={s.panel}>
        <Kept store={store} at="body" />
        {spot ? <>
          <Row><View style={s.fill}><Txt kind="head">{spot.name}</Txt></View><Btn tone="plain" label="Edit" onPress={() => setEdit(true)} style={s.small} testID="v2-edit" /></Row>
          <Txt>{spot.kind === 'always' ? spot.words : spot.kind === 'settled' ? `Quiet since ${spot.quietSince}. ${spot.words}` : `It ${spot.feel} ${spot.stops === 'nothing much' ? '' : spot.stops}. ${w && w.of > 1 ? `In the week to ${dateOf(day).short} you noticed it on ${w.noticed} of ${w.of} days.` : 'Form will ask again tomorrow morning.'}`}</Txt>
          {spot.id === 'knee' ? <Row wrap gap={4}><Go label="Same days" icon={null} onPress={() => nav.go('around')} testID="v2-around" /><Go label="Fix a day" icon={null} onPress={() => setOneDay(Math.min(day, TODAY - 1))} testID="v2-day" /><Go label="For a physio" icon={null} onPress={() => nav.go('page')} testID="v2-page" /></Row> : null}
          {nav.at === 'around' ? <Txt kind="small" tone="soft">{sameDaysLine(spotOf(store, 'knee')?.days ?? [], 'lunges')} {NOT_A_CAUSE}</Txt> : null}
        </> : spots.length ? roomy ? null : <Txt>{past ? `The week to ${dateOf(day).long}.` : `${spots.filter((x) => x.kind === 'now').length === 1 ? 'One spot' : `${spots.filter((x) => x.kind === 'now').length} spots`} now, one quiet since 12 December. The rest is as usual.`}</Txt> : <Private />}
        {spots.length ? <><Scrub testID="v2-weeks" label="Go back through the weeks" value={day} max={TODAY} name={(d) => dateOf(d).long} onChange={setDay} /><Row><Txt kind="small" tone="soft">{dateOf(0).short}</Txt><View style={s.fill} /><Txt kind="smallStrong">{past ? dateOf(day).short : 'Drag to go back'}</Txt><View style={s.fill} /><Txt kind="small" tone="soft">Today</Txt></Row></> : null}
      </View>
    </Screen>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, stage: { flex: 1, minHeight: sp(50) }, head: { position: 'absolute', left: size.gutter, right: sp(3), top: 0, flexDirection: 'row' }, tools: { position: 'absolute', left: sp(4), right: sp(4), bottom: sp(1), flexDirection: 'row', justifyContent: 'space-between' }, tool: { paddingHorizontal: sp(4), minHeight: size.target }, small: { paddingHorizontal: sp(2) },
  panel: { paddingHorizontal: size.gutter, paddingTop: sp(2), paddingBottom: sp(1), gap: sp(1) },
});
