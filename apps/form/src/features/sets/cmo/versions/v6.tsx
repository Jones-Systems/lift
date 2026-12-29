// 6. Which do you like better, this or this? Form shows the same place with and without a part, and you choose by looking.
// Learned from an eye test: two views at a time, "about the same" is a fine answer, and nothing changes until the end.
import { useState } from 'react';
import { View } from 'react-native';
import { DAY, effects, Gear, keptLine, LIFT_LINE, LIFT_TITLE, MOVES, Page, StartButton, useApp, type Version } from '../app';
import { are, blocked, changed, EVERYTHING, isOn, listed, NORMAL, NOTHING, onParts, part, PARTS, start, tabsOf, type Levels, type PartId } from '../model';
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
      {pieces.length ? null : <View style={x('gap-8 pt-10')}>{MOVES.map((m) => <T key={m.name} k="head" c="soft">{m.name}</T>)}</View>}
      <Btn kind="word" testID="cmo-compare" label={onParts(s).length ? 'Too much here? Compare it with less' : 'Compare this with a little more'} onPress={() => { act({ type: 'settle' }); put({ only: null, at: undefined, picked: undefined }); go('compare'); }} />
    </Page>
  );
}

/** A Form screen, drawn small enough to compare and large enough to read, with the part in question marked. */
function Glimpse({ id, level }: { id: PartId; level: Levels }) {
  const { s, size } = useApp(), { x } = useLook(), p = part(id), shown = level[id] !== 'off', at = { ...s, level }, tabs = tabsOf(level), place = id === 'reports' ? 'History' : id === 'reminders' ? 'Your phone, 7:30 am on a lifting day' : 'Today';
  const mark = (on: boolean) => (on ? 'bg-quiet r-16 px-14 py-10 ml--14 mr--14' : 'py-4');
  return (
    <View style={x(`bg-panel edge-line r-28 p-22 gap-12 between ${size.height > 740 ? 'minh-390' : 'minh-300'}`)} accessible accessibilityLabel={`${place}, ${shown ? 'with' : 'without'} ${p.name}`}>
      <View style={x('gap-10')}>
        <T k="small" c="soft">{place}</T>
        {id === 'reminders' ? (shown ? <View style={x('bg-quiet r-18 p-16 gap-2')}><T k="strong">Form</T><T>Full-body strength today, about 35 minutes.</T></View> : <T k="head">No notice. You open Form when you want to.</T>)
          : id === 'reports' ? <>{shown ? <View style={x(mark(true))}><T k="strong">Your week</T><T k="small" c="soft">{p.line}</T></View> : null}{['Friday 25 December', 'Tuesday 22 December', 'Friday 18 December'].map((d) => <View key={d} style={x('py-4')}><T k="strong">{d}</T><T k="small" c="soft">{LIFT_TITLE}</T></View>)}</>
          : <>
            <View><T k="head">{LIFT_TITLE}</T><T k="small" c="soft">{LIFT_LINE}</T></View>
            <View style={x('bg-accent r-20 minh-40 center mid')}><T k="note" c="on">Start</T></View>
            {todayPieces(at).map((v) => <View key={v.id} style={x(mark(v.id === id))}><T k="strong">{pieceWords(v.id).title}</T><T k="small" c="soft" lines={1}>{pieceWords(v.id).line}</T></View>)}
          </>}
      </View>
      {id === 'reminders' ? null : <View style={x('row wrap gap-4 ml--10 mr--10')}>{tabs.map((t) => <View key={t} style={x(`px-10 py-6 r-14 ${t === id ? 'bg-quiet' : ''}`)}><T k="small" c={t === id ? 'ink' : 'soft'}>{t[0].toUpperCase() + t.slice(1)}</T></View>)}</View>}
    </View>
  );
}

function Compare() {
  const { s, act, go, back, extra, put } = useApp(), { x } = useLook(), only = (extra.only ?? null) as PartId | null, rounds = only ? [only] : ROUNDS;
  const [at, setAt] = useState(typeof extra.at === 'number' ? extra.at : 0), [view, setView] = useState<'first' | 'second'>('first'), [picked, setPicked] = useState<Partial<Record<PartId, boolean>>>((extra.picked as Partial<Record<PartId, boolean>>) ?? {}), id = rounds[at];
  // Which side has the part changes from round to round, so that neither side becomes the usual answer.
  const withPart = (at % 2 === 0) === (view === 'first'), so = { ...s.level }; for (const [k, v] of Object.entries(picked)) so[k as PartId] = v ? 'on' : 'off'; so[id] = withPart ? 'on' : 'off';
  const answer = (keep: boolean | null) => { if (keep !== null) setPicked({ ...picked, [id]: keep }); setView('first'); setAt(at + 1); };
  if (!id) return <Result picked={picked} again={() => { setAt(0); setPicked({}); put({ picked: undefined, at: undefined }); }} />;
  return (
    <Page tight title={only ? 'With it, or without?' : 'Which is better?'} foot={
      <><Btn label={`I prefer the ${view}`} testID="cmo-prefer" onPress={() => answer(withPart)} /><View style={x('row between wrap')}><Btn kind="word" label="About the same" testID="cmo-same" onPress={() => answer(null)} />{at ? <Btn kind="word" label="Back one" onPress={() => setAt(at - 1)} /> : <Btn kind="word" label="Stop here" onPress={back} />}</View></>
    }>
      <Seg label="Look at" testID="cmo-view" value={view} options={[{ value: 'first', label: 'First' }, { value: 'second', label: 'Second' }]} onChange={setView} />
      <View testID="cmo-view-shown"><Glimpse id={id} level={so} /></View>
      <T k="small" c="soft">{`${only ? '' : `${at + 1} of ${rounds.length}. `}The difference is ${part(id).inline}. Nothing changes yet.`}</T>
    </Page>
  );
}

function Result({ picked, again }: { picked: Partial<Record<PartId, boolean>>; again: () => void }) {
  const { s, act, go, put } = useApp(), { x } = useLook(), next: Levels = Object.fromEntries(PARTS.map((p) => [p.id, picked[p.id] === undefined ? s.level[p.id] : picked[p.id] ? 'on' : 'off'])) as Levels;
  const moved = changed(s.level, next), off = moved.filter((id) => next[id] === 'off'), on = moved.filter((id) => next[id] !== 'off'), names = (ids: readonly PartId[]) => listed(ids.map((id) => part(id).name)), stay = PARTS.filter((p) => next[p.id] !== 'off').map((p) => p.id);
  const use = () => { act({ type: 'all', level: next, text: [off.length ? `${names(off)} ${are(off)} off.` : '', on.length ? `${names(on)} ${are(on)} on.` : ''].filter(Boolean).join(' ') }); put({ only: null, picked: undefined, at: undefined }); go('today'); };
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
