// 7. Refined: three things, once a month. The person names up to three things and rates each from 0 to 10 at the start of a
// month. Last month's answer is shown only after the new one. The pattern comes from therapists who let people name and rate
// their own activities; here it is the person's own view and never a medical score.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { CoachTab, DateLine, PlanTab, ProgressTab, TodaysWorkout, WorkoutTab } from './app';
import { GOAL_LIST, MOVES, movesIn, useKept, worrying, type VersionProps } from './data';
import { k } from './tokens';
import { Appear, Btn, Changed, Chip, Chips, Col, Field, Hair, Page, Pic, Private, Row, SeeSomeone, Step, T, Tap, useFrame, useLook, type TabId } from './ui';

type Thing = { id: string; name: string; marks: { month: string; n: number; why?: string }[] };
type Kept = { things: Thing[]; asked: boolean; status: 'on' | 'away' };
const m = (...n: number[]) => n.map((x, i) => ({ month: ['November', 'December', 'January', 'February'].slice(-n.length)[i], n: x }));
const THINGS: Thing[] = [
  { id: 'floor', name: 'Getting up from the floor', marks: m(3, 3, 4, 5) }, { id: 'stairs', name: 'Carrying the shopping upstairs', marks: m(4, 5, 5, 5) }, { id: 'garden', name: 'A whole afternoon in the garden', marks: m(6, 4, 5, 6) },
];
const seed = (start: VersionProps['start']): Kept => {
  if (start === 'none') return { things: [], asked: true, status: 'on' };
  if (start === 'new') return { things: THINGS.slice(0, 2).map((x, i) => ({ ...x, marks: [{ month: 'March', n: i + 4 }] })), asked: true, status: 'on' };
  if (start === 'hard') return { things: THINGS.map((x, i) => ({ ...x, marks: [...x.marks, { month: 'March', n: [3, 5, 6][i], why: i ? undefined : 'A busy month, or not well' }] })), asked: true, status: 'on' };
  if (start === 'done') return { things: THINGS.slice(1).map((x, i) => ({ ...x, marks: [...x.marks, { month: 'March', n: [6, 7][i] }] })), asked: true, status: 'on' };
  return { things: THINGS, asked: start === 'going', status: start === 'paused' ? 'away' : 'on' };
};
const WHY = ['A busy month, or not well', 'I tried something harder', 'It hurts', 'I could before, and now I can’t', 'Not sure'];

/** The scale: tap or slide anywhere on it, or step with the buttons. Nothing is chosen until the person chooses. */
function Scale({ n, onChange }: { n: number | null; onChange: (n: number) => void }) {
  const look = useLook(), [w, setW] = useState(1), at = (x: number) => onChange(Math.max(0, Math.min(10, Math.round((x - k.knob / 2) / (w - k.knob) * 10)))), left = n === null ? 0 : n / 10 * (w - k.knob);
  return (
    <Col g={10}>
      <View testID="sgl-scale" accessible accessibilityRole="adjustable" accessibilityLabel="From 0, can’t do it, to 10, no trouble at all" accessibilityValue={n === null ? undefined : { min: 0, max: 10, now: n }} onLayout={(e) => setW(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={(e) => at(e.nativeEvent.locationX)} onResponderMove={(e) => at(e.nativeEvent.locationX)} style={{ height: k.button, justifyContent: 'center' }}>
        <View pointerEvents="none" style={{ height: k.track, borderRadius: k.track, backgroundColor: look.soft }} />
        {Array.from({ length: 11 }, (_, i) => <View key={i} pointerEvents="none" style={{ position: 'absolute', left: i / 10 * (w - k.knob) + k.knob / 2 - k.track3, width: k.track, height: k.track, borderRadius: k.track, backgroundColor: look.mute }} />)}
        {n === null ? null : <><View pointerEvents="none" style={{ position: 'absolute', height: k.track, borderRadius: k.track, backgroundColor: look.accent, width: left + k.knob / 2 }} /><View pointerEvents="none" style={{ position: 'absolute', left, width: k.knob, height: k.knob, borderRadius: k.knob, backgroundColor: look.accent }} /></>}
      </View>
      <Row between top g={20}><T v="small" c="mute" flex>0, can’t do it</T><T v="small" c="mute" flex style={{ textAlign: 'right' }}>10, no trouble at all</T></Row>
      <Row center><Step what="your answer" value={n === null ? '–' : String(n)} onLess={() => onChange(Math.max(0, (n ?? 5) - 1))} onMore={() => onChange(Math.min(10, (n ?? 5) + 1))} lessOff={n === 0} moreOff={n === 10} /></Row>
    </Col>
  );
}
/** One thing's answers over the months. Always the whole scale from 0 to 10, so a small change looks small. */
function Months({ thing, h = 74 }: { thing: Thing; h?: number }) {
  const look = useLook(), { width } = useFrame(), w = width - look.gutter * 2, x = (i: number) => 8 + (thing.marks.length < 2 ? 0 : i / (thing.marks.length - 1) * (w - 16)), y = (n: number) => 8 + (1 - n / 10) * (h - 16);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={thing.marks.map((p) => `${p.month} ${p.n}`).join(', ')}>
      <Svg width={w} height={h}><Line x1={0} x2={w} y1={y(0)} y2={y(0)} stroke={look.line} strokeWidth={k.hair} /><Line x1={0} x2={w} y1={y(10)} y2={y(10)} stroke={look.line} strokeWidth={k.hair} />
        <Polyline points={thing.marks.map((p, i) => `${x(i)},${y(p.n)}`).join(' ')} fill="none" stroke={look.accent} strokeWidth={k.stroke} strokeLinejoin="round" />{thing.marks.map((p, i) => <Circle key={i} cx={x(i)} cy={y(p.n)} r={i === thing.marks.length - 1 ? 7 : 4.5} fill={look.accent} stroke={look.paper} strokeWidth={k.stroke} />)}</Svg>
      <Row between><T v="small" c="mute">{`${thing.marks[0].month}: ${thing.marks[0].n}`}</T>{thing.marks.length > 1 ? <T v="small" c="mute">{`${thing.marks.at(-1)!.month}: ${thing.marks.at(-1)!.n}`}</T> : null}</Row>
    </View>
  );
}

export default function V7({ start }: VersionProps) {
  const look = useLook(), { s, change: set, undo, said, quiet } = useKept<Kept>(seed(start));
  const [tab, setTab] = useState<TabId>(start === 'going' || start === 'hard' || start === 'done' ? 'progress' : 'today'), [view, setView] = useState<'home' | 'rate' | 'name' | 'thing'>('home'), [i, setI] = useState(0), [n, setN] = useState<number | null>(null), [seen, setSeen] = useState(false), [why, setWhy] = useState<string | null>(null), [worry, setWorry] = useState(false), [got, setGot] = useState<{ n: number; why?: string }[]>([]);
  const [words, setWords] = useState(''), [thing, setThing] = useState('floor'), [rename, setRename] = useState<string | null>(null);
  const home = (t: TabId = 'today') => { setView('home'); setTab(t); setWorry(false); }, rate = () => { quiet(); setI(0); setN(null); setSeen(false); setWhy(null); setGot([]); setView('rate'); };

  if (view === 'rate' && s.things[i]) {
    const t = s.things[i], was = t.marks.at(-1), diff = n === null || !was ? 0 : n - was.n, down = seen && diff <= -2;
    const next = () => {
      if (!seen && was) { setSeen(true); return; }
      const all = [...got, { n: n ?? 0, why: why ?? undefined }];
      if (i < s.things.length - 1) { setGot(all); setI(i + 1); setN(null); setSeen(false); setWhy(null); return; }
      set({ asked: true, things: s.things.map((x, j) => ({ ...x, marks: [...x.marks, { month: 'March', ...all[j] }] })) }, 'That was March. Form asks again on 1 April.'); home('progress');
    };
    return (
      <Page back={() => { if (seen) { setSeen(false); setWhy(null); } else home(); }} right={<T c="mute">{`${i + 1} of ${s.things.length}`}</T>} scrollKey={i} testID="sgl-v7-rate" foot={worry ? null : <Btn label={!seen && was ? 'That’s my answer' : i < s.things.length - 1 ? 'Next' : 'Done'} disabled={n === null || (down && !why)} onPress={next} testID="sgl-next" />}>
        {worry ? <SeeSomeone onHold={() => { set({ things: s.things.filter((x) => x.id !== t.id) }, `Form stops asking about ${t.name.toLowerCase()}.`); home(); }} onBack={() => { setWorry(false); setWhy(null); }} /> : <Appear key={i}><Col g={look.gap}>
          <T v="title" header>{t.name}</T><T c="mute">How has it been this past month?</T>
          <T v="big" center>{n === null ? '–' : n}</T>
          {!seen ? <Scale n={n} onChange={setN} /> : <Appear><Col g={14}>
            <T v="head">{`In ${was?.month} you said ${was?.n}.`}</T>
            <T>{diff === 0 ? 'The same as then. That is an answer too.' : Math.abs(diff) === 1 ? 'One point up or down can just be the day.' : diff > 1 ? 'You find it easier than you did.' : 'You find it harder than you did. What was different?'}</T>
            {down ? <Chips>{WHY.map((x, j) => <Chip key={x} label={x} on={why === x} onPress={() => { setWhy(x); if (j === 2 || j === 3) setWorry(true); }} testID={`sgl-why-${j}`} />)}</Chips> : null}
          </Col></Appear>}
        </Col></Appear>}
      </Page>
    );
  }
  if (view === 'name') {
    const add = () => { if (worrying(words)) { setWorry(true); return; } const id = `own${Date.now()}`; set({ things: [...s.things, { id, name: words.trim(), marks: n === null ? [] : [{ month: 'March', n }] }] }, 'Added. Form asks again on 1 April.'); setWords(''); setN(null); home('progress'); };
    return (
      <Page back={() => home(s.things.length ? 'progress' : 'today')} foot={worry ? null : <Btn label="Add it" disabled={words.trim().length < 5 || n === null} onPress={add} testID="sgl-add" />}>
        {worry ? <SeeSomeone onBack={() => { setWorry(false); setWords(''); }} /> : <>
          <T v="title" header>What is harder than you’d like?</T>
          <Field one value={words} onChange={setWords} label="Something from your own life" placeholder="Getting out of the car" testID="sgl-goal-words" />
          {words.trim().length < 5 ? <Chips>{GOAL_LIST.filter((g) => !s.things.some((x) => x.id === g.id)).map((g) => <Chip key={g.id} label={g.short} onPress={() => setWords(g.ing.charAt(0).toUpperCase() + g.ing.slice(1))} testID={`sgl-example-${g.id}`} />)}</Chips> : <Appear><Col g={14}><T v="head">How is it now?</T><T v="big" center>{n === null ? '–' : n}</T><Scale n={n} onChange={setN} /></Col></Appear>}
        </>}
      </Page>
    );
  }
  const one = s.things.find((x) => x.id === thing);
  if (view === 'thing' && one) return (
    <Page back={() => { setRename(null); home('progress'); }} testID="sgl-v7-thing">
      <T v="title" header>{one.name}</T>
      {one.marks.length ? <Months thing={one} h={120} /> : null}
      {one.marks.filter((x) => x.why).map((x) => <T key={x.month} c="mute">{`${x.month}: ${x.why?.toLowerCase()}.`}</T>)}
      {movesIn(one.name).length ? <T>{`In your plan for this: ${movesIn(one.name).map((x) => `${MOVES[x].name.toLowerCase()} (${MOVES[x].days})`).join(', ')}.`}</T> : <T>Nothing in your plan was picked for this one. Coach can help you find something.</T>}
      <T v="small" c="mute">The numbers are your own view. Form doesn’t work them out from what you lift.</T><Hair />
      {rename === null ? <Btn kind="text" label="Change the wording" onPress={() => setRename(one.name)} testID="sgl-reword" /> : <Appear><Col g={10}><Field one value={rename} onChange={setRename} label="The new wording" testID="sgl-reword-words" /><Btn label="Save the wording" disabled={rename.trim().length < 5} onPress={() => { set({ things: s.things.map((x) => (x.id === one.id ? { ...x, name: rename.trim() } : x)) }, 'Reworded.'); setRename(null); home('progress'); }} testID="sgl-reword-save" /></Col></Appear>}
      <Btn kind="text" label="It’s easy now, make room for another" onPress={() => { set({ things: s.things.filter((x) => x.id !== one.id) }, `${one.name}: finished. There is room for another.`); home('progress'); }} testID="sgl-finish" />
      <Btn kind="text" label="Stop asking about this" onPress={() => { set({ things: s.things.filter((x) => x.id !== one.id) }, 'Form stops asking.'); home('progress'); }} testID="sgl-drop" />
    </Page>
  );
  if (tab === 'plan') return <PlanTab onTab={setTab} />;
  if (tab === 'workout') return <WorkoutTab onTab={setTab} />;
  if (tab === 'coach') return <CoachTab onTab={setTab} />;
  if (tab === 'progress' && !s.things.length) return <ProgressTab onTab={setTab} extra={<Changed text={said} onUndo={undo} />} under={<Btn kind="quiet" label="Name something from everyday life" onPress={() => { quiet(); setView('name'); }} />} />;
  if (tab === 'progress') return (
    <Page tab="progress" onTab={(t) => { quiet(); setTab(t); }} title="How it goes for you" testID="sgl-v7-progress">
      <Changed text={said} onUndo={undo} />
      {s.things.map((t) => <Tap key={t.id} onPress={() => { quiet(); setThing(t.id); setView('thing'); }} g={8} testID={`sgl-thing-${t.id}`} label={`${t.name}. ${t.marks.at(-1)?.n ?? 'Not rated'} out of 10 now.`}><Row between base g={12}><T v="strong" flex>{t.name}</T><T v="head" serif>{t.marks.at(-1)?.n ?? '–'}</T></Row>{t.marks.length > 1 ? <Months thing={t} h={58} /> : <T v="small" c="mute">First answer. There is something to compare on 1 April.</T>}</Tap>)}
      {s.things.length < 3 ? <Btn kind="quiet" icon="plus" label="Name another" onPress={() => { quiet(); setN(null); setWords(''); setView('name'); }} testID="sgl-add-new" /> : null}
      <Private text="0 is can’t do it, 10 is no trouble at all. Only you see this." />
      <Btn kind="text" label={s.status === 'away' ? 'Start asking again' : 'Pause the monthly questions'} onPress={() => set({ status: s.status === 'away' ? 'on' : 'away' }, s.status === 'away' ? 'Form asks on 1 April.' : 'Paused. Months without an answer stay empty, and that’s fine.')} testID="sgl-away" />
    </Page>
  );
  return (
    <Page tab="today" onTab={(t) => { quiet(); setTab(t); }} testID="sgl-v7-today">
      <DateLine /><Changed text={said} onUndo={undo} />
      {!s.things.length ? <Col g={14}><T v="title" header>What is harder than you’d like?</T><T>Name one to three things. Once a month you say how each one goes. Form keeps your answers side by side.</T><Btn label="Name the first" onPress={() => { setN(null); setWords(''); setView('name'); }} testID="sgl-start" /></Col>
        : s.status === 'away' ? <T c="mute">The monthly questions are paused. You can start them again in Progress.</T>
          : !s.asked ? <Col g={14}><T v="title" header>{s.things.length === 1 ? 'One question for March' : `${['', '', 'Two', 'Three'][s.things.length]} questions for March`}</T><T>{`${s.things.map((t, j) => (j ? t.name.charAt(0).toLowerCase() + t.name.slice(1) : t.name)).join(', ')}. How do they go now?`}</T><Btn label="Answer now" onPress={rate} testID="sgl-rate" /><Btn kind="text" label="Skip March" onPress={() => set({ asked: true }, 'Skipped. Form asks again on 1 April.')} testID="sgl-skip" /></Col>
            : <Tap onPress={() => setTab('progress')}><Row between g={12}><T c="mute" flex>Your answers for this month are in Progress.</T><Pic name="arrow-right" c={look.accent} size={k.iconSmall} /></Row></Tap>}
      <TodaysWorkout onOpen={() => setTab('workout')} />
    </Page>
  );
}
