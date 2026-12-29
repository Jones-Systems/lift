// 6. Which do you like better, this or this? Form shows the same place with and without a part, and you choose by looking.
// Learned from an eye test: two views at a time, "about the same" is a fine answer, and nothing changes until the end.
import { useState } from 'react';
import { View } from 'react-native';
import { DAY, effects, Gear, keptLine, LIFT_LINE, LIFT_TITLE, Page, StartButton, useApp, type Version } from '../app';
import { blocked, changed, EVERYTHING, isOn, listed, NORMAL, NOTHING, onParts, part, PARTS, start, tabsOf, type Levels, type PartId } from '../model';
import { About, OwnPage, pieceWords, todayPieces } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Icon, Rise, Seg, T, Tap, useLook } from '../ui';

/** The two private parts are never put in front of anyone. They are named at the end for those who want them. */
const ROUNDS: readonly PartId[] = ['snacks', 'food', 'coach', 'reports', 'reminders'];

function Today() {
  const { s, act, open, go, put } = useApp(), { x } = useLook(), pieces = todayPieces(s), just = s.last;
  return (
    <Page back={false} right={<Gear />}>
      <View style={x('gap-6 pt-2')}><T k="small" c="soft">{DAY}</T><T k="title" header>{LIFT_TITLE}</T><T c="soft">{LIFT_LINE}</T></View>
      <StartButton />
      {just ? <Changed text={just.text} note={just.parts.some((id) => !isOn(s, id)) ? keptLine(just.parts.filter((id) => !isOn(s, id))) : undefined} onUndo={() => act({ type: 'undo' })} /> : null}
      {pieces.map((p) => <Tap key={p.id} testID={`cmo-piece-${p.id}`} label={`${pieceWords(p.id).title}. ${pieceWords(p.id).line}`} onPress={() => open(p.id)} style={x('row between gap-12 minh-56')}><View style={x('fill gap-2')}><T k="head">{pieceWords(p.id).title}</T><T c="soft">{pieceWords(p.id).line}</T></View><Icon name="chevron-right" c="soft" /></Tap>)}
      <Btn kind="word" testID="cmo-compare" label={onParts(s).length ? 'Too much here? Compare it with less' : 'Compare this with a little more'} onPress={() => { act({ type: 'settle' }); put({ only: null, at: undefined, picked: undefined }); go('compare'); }} />
    </Page>
  );
}

/** The same corner of Form, with or without one part. It is drawn with Form's own words at their real size. */
function View2({ id, shown }: { id: PartId; shown: boolean }) {
  const { s } = useApp(), { x } = useLook(), p = part(id), w = pieceWords(id);
  if (p.place === 'tab') {
    const tabs = tabsOf({ ...s.level, coach: id === 'coach' ? (shown ? 'on' : 'off') : s.level.coach, community: id === 'community' ? (shown ? 'on' : 'off') : 'off' });
    return <View style={x('gap-14')}><T c="soft">Along the bottom of every screen</T><View style={x('row wrap gap-8')}>{tabs.map((t) => <View key={t} style={x(`px-14 py-10 r-20 ${t === id ? 'bg-deep' : ''}`)}><T k="strong">{t[0].toUpperCase() + t.slice(1)}</T></View>)}</View><T>{shown ? 'And an Ask button while you lift.' : 'Nothing to ask while you lift.'}</T></View>;
  }
  if (id === 'reminders') return <View style={x('gap-14')}><T c="soft">Your phone, on a lifting day, 7:30 am</T>{shown ? <View style={x('bg-panel r-20 p-16 gap-2')}><T k="strong">Form</T><T>Full-body strength today, about 35 minutes.</T></View> : <T>Nothing. You open Form when you want to.</T>}</View>;
  return (
    <View style={x('gap-14')}>
      <T c="soft">{p.place === 'history' ? 'History' : 'Today, under your workout'}</T>
      {shown ? <View style={x('bg-panel r-20 p-16 gap-2')}><T k="head">{w.title}</T><T c="soft">{w.line}</T></View> : <T>{p.place === 'history' ? 'Your workouts, by day.' : 'Nothing under your workout.'}</T>}
    </View>
  );
}

function Compare() {
  const { s, act, go, back, extra, put } = useApp(), { x } = useLook(), only = (extra.only ?? null) as PartId | null, rounds = only ? [only] : ROUNDS;
  const [at, setAt] = useState(typeof extra.at === 'number' ? extra.at : 0), [view, setView] = useState<'first' | 'second'>('first'), [picked, setPicked] = useState<Partial<Record<PartId, boolean>>>((extra.picked as Partial<Record<PartId, boolean>>) ?? {}), id = rounds[at];
  // Which side has the part changes from round to round, so that neither side becomes the usual answer.
  const withPart = (at % 2 === 0) === (view === 'first');
  const answer = (keep: boolean | null) => { if (keep !== null) setPicked({ ...picked, [id]: keep }); setView('first'); setAt(at + 1); };
  if (!id) return <Result picked={picked} again={() => { setAt(0); setPicked({}); put({ picked: undefined, at: undefined }); }} />;
  return (
    <Page title={only ? `With ${part(id).name}, or without?` : 'Which do you like better?'} foot={
      <><Btn label={`I prefer the ${view}`} testID="cmo-prefer" onPress={() => answer(withPart)} /><View style={x('row between wrap')}><Btn kind="word" label="About the same" testID="cmo-same" onPress={() => answer(null)} />{at ? <Btn kind="word" label="Back one" onPress={() => setAt(at - 1)} /> : <Btn kind="word" label="Stop here" onPress={back} />}</View></>
    }>
      <Seg label="Look at" testID="cmo-view" value={view} options={[{ value: 'first', label: 'First' }, { value: 'second', label: 'Second' }]} onChange={setView} />
      <Rise key={`${id}${view}`} style={x('bg-quiet r-24 p-22 minh-200 mid')} testID="cmo-view-shown"><View2 id={id} shown={withPart} /></Rise>
      <View style={x('gap-4')}><T c="soft">{`The difference is ${part(id).name}. ${part(id).does}`}</T>{only ? null : <T k="small" c="soft">{`${at + 1} of ${rounds.length}. Nothing changes yet.`}</T>}</View>
    </Page>
  );
}

function Result({ picked, again }: { picked: Partial<Record<PartId, boolean>>; again: () => void }) {
  const { s, act, go, put } = useApp(), { x } = useLook(), next: Levels = Object.fromEntries(PARTS.map((p) => [p.id, picked[p.id] === undefined ? s.level[p.id] : picked[p.id] ? 'on' : 'off'])) as Levels;
  const moved = changed(s.level, next), off = moved.filter((id) => next[id] === 'off'), on = moved.filter((id) => next[id] !== 'off'), names = (ids: readonly PartId[]) => listed(ids.map((id) => part(id).name)), stay = PARTS.filter((p) => next[p.id] !== 'off').map((p) => p.id);
  const use = () => { act({ type: 'all', level: next, text: [off.length ? `${names(off)} ${off.length > 1 ? 'are' : 'is'} off.` : '', on.length ? `${names(on)} ${on.length > 1 ? 'are' : 'is'} on.` : ''].filter(Boolean).join(' ') }); put({ only: null, picked: undefined, at: undefined }); go('today'); };
  return (
    <Page title={moved.length ? 'This is the Form you chose.' : 'You like it as it is.'} foot={moved.length ? <><Btn label="Use this" testID="cmo-use" onPress={use} /><Btn kind="word" style={x('middle')} label="Keep it as it was" onPress={() => go('today')} /></> : <Btn label="Done" onPress={() => go('today')} />}>
      <T>{`Your workout and History${stay.length ? `, with ${names(stay)}` : ', and nothing else'}.`}</T>
      {off.length ? <View style={x('gap-4')}><T k="note">{`Without ${names(off)}`}</T><T c="soft">{`${effects(off, true)} ${keptLine(off)}`}</T></View> : null}
      {on.length ? <View style={x('gap-4')}><T k="note">{`New: ${names(on)}`}</T><T c="soft">{effects(on, false)}</T>{on.includes('reminders') ? <Needs id="reminders" /> : null}</View> : null}
      <Btn kind="word" label="Compare again" onPress={again} />
    </Page>
  );
}

/** Finding one part by name, months later or right away. */
function Names() {
  const { s, act, go, put, extra } = useApp(), { x } = useLook(), looking = (extra.name ?? null) as PartId | null, all = (level: Levels, text: string) => act({ type: 'all', level, text });
  return (
    <Page title="Find a part by name" line="Or compare everything from the start.">
      <Btn kind="quiet" style={x('start')} label="Compare again" testID="cmo-compare" onPress={() => { put({ only: null, at: 0, picked: {} }); go('compare'); }} />
      {s.last ? <Changed text={s.last.text} onUndo={() => act({ type: 'undo' })} /> : null}
      <View style={x('gap-4')}>{PARTS.map((p) => (
        <View key={p.id} style={x('gap-10')}>
          <Tap expanded={looking === p.id} testID={`cmo-row-${p.id}`} label={`${p.name}, ${isOn(s, p.id) ? 'on' : 'off'}`} onPress={() => put({ name: looking === p.id ? null : p.id })} style={x('row between gap-12 minh-56')}><T k="head">{p.name}</T><T c="soft">{isOn(s, p.id) ? 'On' : 'Off'}</T></Tap>
          {looking === p.id ? <Rise style={x('gap-14 pb-10')}><About id={p.id} small />{blocked(s, p.id) ? <Invite onJoined={() => act({ type: 'set', part: p.id, level: 'on' })} /> : <Btn kind="line" style={x('start')} label="See Form with and without it" testID="cmo-one" onPress={() => { put({ only: p.id, at: 0, picked: {} }); go('compare'); }} />}</Rise> : null}
        </View>
      ))}</View>
      <View style={x('gap-2')}><Btn kind="word" label="Only the workout" testID="cmo-nothing" onPress={() => all(NOTHING, 'Only the workout is left.')} /><Btn kind="word" label="Everything" testID="cmo-everything" onPress={() => all(EVERYTHING, blocked(s, 'community') ? 'Everything is on, except Community. It needs an invitation.' : 'Everything is on.')} /><Btn kind="word" label="As Form came" testID="cmo-normal" onPress={() => all(NORMAL, 'Form is as it came.')} /></View>
    </Page>
  );
}

function WayOut({ id }: { id: PartId }) {
  const { go, put } = useApp(), { x } = useLook();
  return <OwnPage id={id} off={`Do without ${part(id).name}`} on="Have it again"><Btn kind="quiet" style={x('start')} label="See Form without it first" onPress={() => { put({ only: id, at: 0, picked: {} }); go('compare'); }} /></OwnPage>;
}
const asked = { notices: 'unasked' } as const;
export const v6: Version = {
  n: 6, title: '6. Refined: which do you like better?', skin: 'refined', Today, screens: { change: Names, compare: Compare },
  setting: { title: 'Compare and choose', line: 'With a part, or without it' }, WayOut,
  states: {
    start: () => ({ s: start(NORMAL, asked) }),
    change: () => ({ s: start(NORMAL, asked), screen: 'compare' }),
    result: () => ({ s: start(NORMAL, asked), screen: 'compare', extra: { at: 5, picked: { snacks: false, food: false, coach: false, reports: true } } }),
    off: () => ({ s: start(NOTHING, asked) }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }) }),
    no: () => ({ s: start(NOTHING, { notices: 'no' }), screen: 'compare', extra: { at: 5, picked: { reminders: true } } }),
    later: () => ({ s: start(NOTHING, asked), screen: 'change', extra: { name: 'food' } }),
  },
};
