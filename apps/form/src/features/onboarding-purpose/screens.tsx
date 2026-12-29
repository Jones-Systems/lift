// The questions, and the screens between them that answer back.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PanResponder, ScrollView, StyleSheet, View } from 'react-native';
import type { FactId } from './facts';
import { FORM_LIMITS } from './facts';
import { FIGURE_CREDIT, MoveFigure, warmFigure } from './figure';
import { Button, Chip, Glyph, Help, s, Segments, Settle, SkinProvider, Tap, TextButton, Thread, Txt, TypeLine, UndoLine, useSkin, Words, type OpenSheet } from './kit';
import {
  AGES, AREAS, areaPhrase, buildWorkout, DAY_LETTERS, DAY_NAMES, EASES, EXPERIENCES, hasNeighbors, heldBack, list, MAX_MOMENTS, MINUTES, momentOf, MOMENTS, MOVES_FOR, patternOf, paused, setsFor, sortDays, SPREAD,
  toggle, warmUp, type Answers, type Kit, type Look, type MomentId, type Place, type Tri,
} from './model';
import { EASIER_SCALE, easier, GROUNDS, R, S } from './tokens';

export type UndoState = Readonly<{ where: string; text: string; before: Answers }> | null;
export type StepProps = Readonly<{
  a: Answers; /** Changes answers. With `where` and `text`, an Undo appears at that place. */ change: (patch: Partial<Answers>, where?: string, text?: string) => void;
  undo: UndoState; onUndo: () => void; open: OpenSheet; next: () => void; onShift: (share: number) => void; onUrgent: () => void;
}>;

export function Head({ title, sub, help }: { title: string; sub?: string; help?: ReactNode }) {
  return <View style={l.head}><View style={s.row}><Txt as="title" header style={s.grow} testID="purpose-title">{title}</Txt>{help}</View>{sub ? <Txt tone="soft">{sub}</Txt> : null}</View>;
}
const Undo = ({ p, where }: { p: StepProps; where: string }) => (p.undo?.where === where ? <UndoLine text={p.undo.text} onUndo={p.onUndo} /> : null);
const Study = ({ p, title, facts, label = 'See the study' }: { p: StepProps; title: string; facts: readonly FactId[]; label?: string }) => <TextButton label={label} testID={`purpose-study-${facts[0]}`} onPress={() => p.open({ title, facts })} />;

/* ---------------- welcome ---------------- */

const SHOWN: readonly { id: MomentId; label: string }[] = [{ id: 'luggage', label: 'Stairs' }, { id: 'garden', label: 'Garden' }, { id: 'floor', label: 'Floor' }];
export function Welcome({ p, onAccount }: { p: StepProps; onAccount: () => void }) {
  const [id, setId] = useState<MomentId>('luggage'), m = momentOf(id), { low } = useSkin();
  useEffect(() => { warmFigure(); }, []);
  return (
    <>
    <ScrollView style={s.grow} contentContainerStyle={l.welcome}>
      <Txt as="title">form</Txt>
      <View style={l.center}>
        <Settle><Txt as="display" header testID="purpose-title">What do you want to be strong for?</Txt></Settle>
        {low ? null : <Settle order={1}><Txt tone="soft">Form begins with your life and works back to the training. Choose a moment to see how.</Txt></Settle>}
        <Settle order={2} style={l.gap16}>
          <Segments label="A moment" testID="purpose-show" options={SHOWN} value={id} onChange={setId} />
          <Thread id={id}>
            <Txt as="heading">{m.title}</Txt>
            {m.asks.map(([pattern, ask]) => <View key={pattern} style={l.ask}><Txt tone="soft">{ask}</Txt><Txt as="smallStrong" tone="accent">{patternOf(pattern).name}</Txt></View>)}
          </Thread>
        </Settle>
      </View>
    </ScrollView>
    <View style={l.welcomeFoot}><Button label="Begin" onPress={p.next} testID="purpose-next" /><View style={l.centerRow}><TextButton center label="I already have an account" tone="ink" onPress={onAccount} testID="purpose-account" /></View></View>
    </>
  );
}

/* ---------------- moments ---------------- */

const ORDER = ['first', 'second', 'third'];
export function Moments(p: StepProps) {
  const { a } = p, [full, setFull] = useState(false);
  const pick = (id: MomentId) => {
    if (!a.moments.includes(id) && a.moments.length >= MAX_MOMENTS) { setFull(true); return; }
    setFull(false); p.change({ moments: toggle(a.moments, id) });
  };
  return (
    <>
      <Head title="Which moments matter most to you?" sub={full ? 'Three is the most. Tap one of yours to let it go.' : 'Choose up to three, most important first.'} />
      <View style={l.moments}>
        {MOMENTS.map((m, i) => <Settle key={m.id} order={i}><TypeLine multi title={m.title} on={a.moments.includes(m.id)} mark={a.moments.indexOf(m.id) + 1} a11y={a.moments.includes(m.id) ? `${m.title}, ${ORDER[a.moments.indexOf(m.id)]}` : m.title} onPress={() => pick(m.id)} testID={`purpose-moment-${m.id}`} /></Settle>)}
      </View>
    </>
  );
}

/* ---------------- today ---------------- */

export function Today(p: StepProps) {
  const { a } = p, [last, setLast] = useState<MomentId>(() => [...a.moments].reverse().find((m) => a.today[m]) ?? a.moments[0]);
  const ease = a.today[last], lead = a.moments[0] === last;
  const reply = !ease ? null
    : ease === 'fine' ? 'Good. Your plan still trains it.'
    : lead ? `Then it gets more work. The first movement for ${momentOf(last).short} has an extra set when your workout is longer than ten minutes.`
    : 'It now counts for more when Form chooses your movements.';
  return (
    <>
      <Head title="How is it for you today?" sub="Harder moments count for more when Form chooses your movements." />
      {a.moments.map((id, i) => (
        <Settle key={id} order={i} style={l.gap8}>
          <View style={s.between}><Txt as="strong" style={s.shrink}>{momentOf(id).title}</Txt>
            {i ? <TextButton label="Move to first" a11y={`Put ${momentOf(id).title} first`} testID={`purpose-first-${id}`} onPress={() => p.change({ moments: [id, ...a.moments.filter((x) => x !== id)] }, 'today', `${momentOf(id).title} is now first.`)} /> : <Txt as="small" tone="soft" style={l.leads}>First</Txt>}</View>
          <Words label={momentOf(id).title} testID={`purpose-today-${id}`} options={EASES} value={a.today[id]} onChange={(e) => { setLast(id); p.change({ today: { ...a.today, [id]: e } }); }} />
          {reply && id === last ? (
            <Thread id={`${last}${ease}`} testID="purpose-reply">
              <Txt>{reply}</Txt>
              {ease !== 'avoid' ? null : <><Txt tone="soft">You are in ordinary company. In a US survey, about one adult in four met both the activity and the strength guidelines.</Txt><Study p={p} title="You are not behind" facts={['few']} label="See the survey" /></>}
            </Thread>
          ) : null}
        </Settle>
      ))}
      <Undo p={p} where="today" />
    </>
  );
}

/* ---------------- what it takes ---------------- */

export function MomentTabs({ ids, value, onChange }: { ids: readonly MomentId[]; value: MomentId; onChange: (id: MomentId) => void }) {
  if (ids.length < 2) return null;
  return <Segments label="Moment" testID="purpose-tab" value={value} onChange={onChange} options={ids.map((id) => ({ id, label: momentOf(id).tab, a11y: momentOf(id).title }))} />;
}
export const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function Asks(p: StepProps) {
  const { a } = p, { g, low, calm } = useSkin(), [id, setId] = useState(a.moments[0]), [at, setAt] = useState(0), [playing, setPlaying] = useState(true);
  const m = momentOf(id), pattern = patternOf(m.asks[at][0]), version = [...pattern.versions].reverse().find((x) => x.figure) ?? pattern.versions[0], gentle = pattern.versions[pattern.versions.length - 1];
  return (
    <>
      <Head title="What this asks of you" />
      <MomentTabs ids={a.moments} value={id} onChange={(x) => { setId(x); setAt(0); }} />
      <Settle key={`${id}${at}`}><Txt as="heading" testID="purpose-demand">{m.asks[at][1]}</Txt></Settle>
      <View style={l.stage}>
        {version.figure ? <MoveFigure move={version.figure} height={low ? S.figureSmall : S.figureTall + (a.moments.length < 2 ? S.x64 : 0)} tone="deep" playing={playing} calm={calm} onToggle={() => setPlaying(!playing)} label={version.id === 'carry' ? 'A person standing with two dumbbells' : `A person doing: ${version.name}`} /> : null}
        {calm ? null : <Tap accessibilityLabel={playing ? 'Pause the figure' : 'Play the figure'} onPress={() => setPlaying(!playing)} style={[s.round, l.play]} testID="purpose-figure-toggle"><Glyph name={playing ? 'pause' : 'play'} size="inline" color={g.ink} /></Tap>}
      </View>
      <View style={l.stageCap}><Txt as="small" tone="soft">One way to train it: </Txt><Txt as="smallStrong">{version.name.toLowerCase()}</Txt><Help about="how moments become movements" testID="purpose-help-asks" onPress={() => p.open({ title: 'From a moment to a movement', body: ['Form looks at what a moment asks of your body and trains those same actions, a little at a time.', FORM_LIMITS[2], `The figure: ${FIGURE_CREDIT}`], facts: ['overview'] })} /></View>
      <Segments label="What it asks" testID="purpose-ask" value={at} onChange={setAt} options={m.asks.map(([x, ask], i) => ({ id: i, label: patternOf(x).short, a11y: `${patternOf(x).name}: ${ask}` }))} />
      <Thread id={`${id}${at}`}><Txt>{gentle.id === version.id ? `${pattern.trains}. Your answers decide which version you get.` : `${pattern.trains}. A gentler way to begin: ${gentle.name.toLowerCase()}.`}</Txt><Txt as="small" tone="soft">Drag the figure to turn it.</Txt></Thread>
    </>
  );
}

/* ---------------- experience ---------------- */

const REPLY: Record<'new' | 'returning' | 'regular', { plan: string; study: string; fact: FactId; title: string }> = {
  new: { plan: 'You begin with two sets of most movements, and gentler versions of the harder ones.', study: 'It does not take much to begin. In the records of 14,690 gym members, one short session a week built roughly 30 to 50% more strength in the first year. That is what they saw, not a promise.', fact: 'once', title: 'One session a week' },
  returning: { plan: 'Begin lighter than you remember. You start with two sets of most movements.', study: 'After ten weeks off, adults in one trial, around age 32, regained their strength quickly. Years away can take longer.', fact: 'break', title: 'After time away' },
  regular: { plan: 'You get a third set in workouts of 30 minutes or more.', study: 'You do not need to empty the tank. In a small eight-week trial, stopping a repetition or two early grew thigh muscle about as much.', fact: 'shortOfFailure', title: 'How hard is hard enough' },
};
export function Experience(p: StepProps) {
  const { a } = p, r = a.experience ? REPLY[a.experience] : null;
  return (
    <>
      <Head title="How much strength training have you done?" />
      <View style={l.choices} accessibilityRole="radiogroup" accessibilityLabel="How much strength training you have done">{EXPERIENCES.map((e, i) => { const on = a.experience === e.id; return (
        <Settle key={e.id} order={i}>
          <TypeLine title={e.title} detail={e.detail} on={on} onPress={() => p.change({ experience: e.id })} testID={`purpose-experience-${e.id}`} />
          {on && r ? <View style={l.under}><Thread id={e.id} testID="purpose-reply"><Txt as="strong">{r.plan}</Txt><Txt tone="soft" style={l.top8}>{r.study}</Txt><Study p={p} title={r.title} facts={[r.fact]} /></Thread></View> : null}
        </Settle>); })}</View>
    </>
  );
}

/* ---------------- week ---------------- */

export function Week(p: StepProps) {
  const { a } = p, { g, easy, large } = useSkin(), days = sortDays(a.days), n = days.length, total = n * a.minutes;
  const hours = total < 60 ? `${total} minutes` : total % 60 ? `${Math.floor(total / 60)} h ${total % 60} min` : `${total / 60} ${total === 60 ? 'hour' : 'hours'}`;
  return (
    <>
      <Head title="Which days could hold a workout?" />
      {large ? <View style={s.wrapRow}>{DAY_NAMES.map((d, i) => <Chip key={d} label={d} on={a.days.includes(i)} onPress={() => p.change({ days: sortDays(toggle(a.days, i)) })} testID={`purpose-day-${i}`} />)}</View> : <View style={l.days}>
        {DAY_LETTERS.map((d, i) => { const on = a.days.includes(i); return (
          <Tap key={DAY_NAMES[i]} accessibilityRole="checkbox" accessibilityLabel={DAY_NAMES[i]} accessibilityState={{ checked: on }} aria-checked={on} testID={`purpose-day-${i}`} onPress={() => p.change({ days: sortDays(toggle(a.days, i)) })} style={l.dayTarget}><View style={[l.day, { backgroundColor: on ? g.chosen : g.rest }, easy && { borderWidth: S.x2, borderColor: g.line }]}>
            <Txt as="heading" color={on ? g.onChosen : g.ink}>{d}</Txt>{on ? <Txt as="small" color={g.onChosenSoft}>{a.minutes}</Txt> : null}
          </View></Tap>); })}
      </View>}
      <View style={l.gap8}><Txt as="smallStrong">Or let Form spread them</Txt><Segments label="Days a week" testID="purpose-spread" value={n && days.join() === SPREAD[n]?.join() ? n : null} options={[1, 2, 3, 4].map((x) => ({ id: x, label: x === 1 ? '1 day' : `${x} days` }))} onChange={(x) => p.change({ days: SPREAD[x] }, 'week', 'Days changed.')} /></View>
      <View style={l.gap8}><Txt as="smallStrong">Minutes each time</Txt><Segments label="Minutes each time" testID="purpose-minutes" value={a.minutes} options={MINUTES.map((x) => ({ id: x, label: String(x), a11y: `${x} minutes` }))} onChange={(minutes) => p.change({ minutes })} /></View>
      <Undo p={p} where="week" />
      {n ? (
        <Thread id={`${days.join()}${a.minutes}`} testID="purpose-reply">
          <Txt as="strong">{n === 1 ? `One workout a week: ${a.minutes} minutes, ${MOVES_FOR[a.minutes]} movements.` : `${n} workouts a week, ${hours} in all, with ${MOVES_FOR[a.minutes]} movements each.`}</Txt>
          <Txt tone="soft" style={l.top8}>
            {n === 1 ? 'Some activity is linked to better health than none. The World Health Organization suggests strength work on two or more days, so a second is there when you want it.'
              : a.minutes === 10 ? 'Ten minutes holds three movements. Longer workouts have room for more of what your moments ask.'
              : hasNeighbors(days) ? 'Two days in a row is fine if that is your week. A day between them gives sore muscles more time.'
              : 'A day or more between them gives sore muscles time.'}
          </Txt>
          <Study p={p} title="How often" facts={n === 1 ? ['who', 'some', 'once'] : a.minutes === 10 ? ['who', 'some'] : ['who', 'habit']} label={n === 1 ? 'See the sources' : 'Why two days or more'} />
        </Thread>
      ) : null}
    </>
  );
}

/* ---------------- place ---------------- */

const PLACES: readonly { id: Place; label: string }[] = [{ id: 'home', label: 'At home' }, { id: 'gym', label: 'At a gym' }, { id: 'both', label: 'Both' }];
const KIT: readonly { id: Kit; label: string }[] = [{ id: 'dumbbells', label: 'Dumbbells' }, { id: 'bands', label: 'Resistance bands' }];
export function PlaceStep(p: StepProps) {
  const { a } = p, plan = a.place ? buildWorkout(a) : [], bare = buildWorkout({ ...a, place: 'home', kit: [] });
  const changes = plan.flatMap((x) => { const was = bare.find((y) => y.pattern.id === x.pattern.id); return was && was.version.id !== x.version.id ? [{ name: x.version.name, was: was.version.name.toLowerCase() }] : []; });
  return (
    <>
      <Head title="Where will you train, and with what?" />
      <Words label="Place" testID="purpose-place" options={PLACES} value={a.place} onChange={(place) => p.change({ place })} />
      {a.place === 'home' || a.place === 'both' ? (
        <View style={l.gap8}><Txt as="smallStrong">Anything at home? Leave it empty if not.</Txt><View style={s.wrapRow}>{KIT.map((k) => <Chip key={k.id} label={k.label} on={a.kit.includes(k.id)} onPress={() => p.change({ kit: toggle(a.kit, k.id) })} testID={`purpose-kit-${k.id}`} />)}</View></View>
      ) : null}
      {a.place ? (
        <Thread id={`${a.place}${a.kit.join()}`} testID="purpose-reply">
          <Txt as="strong">{changes.length ? `${a.place === 'gym' ? 'At a gym' : `With ${list(a.kit.map((k) => (k === 'bands' ? 'a band' : k)))}`}, ${changes.length === plan.length ? 'every movement changes' : `${changes.length} of your ${plan.length} movements ${changes.length === 1 ? 'changes' : 'change'}`}.` : a.kit.length ? 'Your first movements need nothing more. What you have is there to swap to.' : 'What you have at home is enough.'}</Txt>
          {changes.length ? changes.map((x) => <View key={x.name} style={l.top8}><Txt>{x.name}</Txt><Txt as="small" tone="soft">instead of {x.was}</Txt></View>)
            : <Txt tone="soft" style={l.top8}>You begin with {list(plan.map((x) => x.version.name.toLowerCase().replace(/, .*/, '')))}.</Txt>}
          {a.place === 'both' ? <Txt as="small" tone="soft" style={l.top8}>The plan works at home, with machines to swap to when you are at the gym.</Txt> : null}
        </Thread>
      ) : null}
    </>
  );
}

/* ---------------- what to expect ---------------- */

const STAGES: readonly { label: string; name: string; feel: string; facts: readonly FactId[]; studies: string }[] = [
  { label: 'At first', name: 'The first workouts', feel: 'It may feel new, and a little clumsy. Some soreness is common and usually passes in a few days.', facts: ['safety'], studies: 'Across 378 trials, mostly supervised, exercise did not raise the risk of serious harm. Minor complaints were somewhat more common.' },
  { label: 'Weeks', name: 'The first weeks', feel: 'The movements come first: you stop thinking about where your feet go. Bigger changes usually take longer.', facts: ['habit', 'enjoy'], studies: 'Habits took about two months to settle, with a range from 18 to 254 days. Missing one day did not set people back.' },
  { label: 'Months', name: 'After a few months', feel: 'By now some people have gained a lot of strength, and some very little. Both are normal.', facts: ['range', 'fifty', 'eighty'], studies: 'On one 12-week program, gains ran from 0% to 250%. In pooled trials, adults aged 50 and over got 24 to 33% stronger, mostly with supervision.' },
  { label: 'Later', name: 'Later on', feel: 'It becomes part of the week. Holidays, colds and busy months will interrupt it, and that is fine.', facts: ['keepMoving', 'break'], studies: 'Among adults with sore leg joints, about an hour a week of moderate activity was linked to keeping their mobility over four years. A link is not proof.' },
];
export function Ahead(p: StepProps) {
  const { a } = p, [id, setId] = useState(a.moments[0]), [at, setAt] = useState(0), stage = STAGES[at], m = momentOf(id);
  const move = (i: number) => { setAt(i); p.onShift(i / (STAGES.length - 1)); };
  return (
    <>
      <Head title="What you may notice" />
      <MomentTabs ids={a.moments} value={id} onChange={setId} />
      <TimeLine at={at} onMove={move} />
      <Settle key={`${id}${at}`} style={l.aheadText}><Txt as="title" testID="purpose-ahead">{m.ahead[at]}</Txt></Settle>
      <Thread id={String(at)}>
        <Txt>{stage.feel}</Txt>
        <Txt tone="soft" style={l.top8}>{stage.studies}</Txt>
        <Study p={p} title={stage.name} facts={stage.facts} label="See the studies" />
      </Thread>
      <Txt as="small" tone="soft">These are Form’s expectations, not a promise. Only the numbers come from studies.</Txt>
    </>
  );
}
/** Drag along it or tap a time. The knob goes to the nearest stop. */
function TimeLine({ at, onMove }: { at: number; onMove: (i: number) => void }) {
  const { g, large } = useSkin(), width = useRef(1), last = STAGES.length - 1, now = useRef(at), send = useRef(onMove); now.current = at; send.current = onMove;
  const start = useRef(0), spot = ((at + 0.5) / STAGES.length) * 100;
  const to = (x: number) => { const i = Math.max(0, Math.min(last, Math.floor((x / width.current) * STAGES.length))); if (i !== now.current) send.current(i); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, d) => Math.abs(d.dx) > Math.abs(d.dy), onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { start.current = e.nativeEvent.locationX; to(start.current); }, onPanResponderMove: (_, d) => to(start.current + d.dx),
  })).current;
  return (
    <View>
      <View {...pan.panHandlers} onLayout={(e) => { width.current = Math.max(1, e.nativeEvent.layout.width); }} style={l.time} testID="purpose-time" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        <View pointerEvents="none" style={[l.timeTrack, { backgroundColor: g.line }]} />
        <View pointerEvents="none" style={[l.timeTrack, { backgroundColor: g.accent, right: `${100 - spot}%` }]} />
        <View pointerEvents="none" style={[l.knob, { backgroundColor: g.accent, left: `${spot}%` }]} />
      </View>
      <View style={[l.stops, large && s.wrap]} accessibilityRole="radiogroup" accessibilityLabel="Time">{STAGES.map((x, i) => <Tap key={x.label} onPress={() => onMove(i)} testID={`purpose-stage-${i}`} accessibilityRole="radio" accessibilityLabel={x.name} accessibilityState={{ checked: i === at }} aria-checked={i === at} style={[l.stop, large && l.stopLarge]}><Txt as={i === at ? 'smallStrong' : 'small'} tone={i === at ? 'ink' : 'soft'} center>{x.label}</Txt></Tap>)}</View>
    </View>
  );
}

/* ---------------- careful ---------------- */

const TRI: readonly { id: Tri; label: string }[] = [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }, { id: 'unsure', label: 'Not sure' }];
export function Careful(p: StepProps) {
  const { a } = p, bare = buildWorkout({ ...a, areas: [], worse: null }), plan = buildWorkout(a), held = heldBack(a);
  const swaps = plan.flatMap((x) => { const was = bare.find((y) => y.pattern.id === x.pattern.id); return was && was.version.id !== x.version.id ? [`${was.version.name} becomes ${x.version.name.toLowerCase()}`] : []; });
  // Two beats: once the first question is answered it folds to one line, so the health question is in view.
  const settled = a.areasSaid === 'none' || (a.areas.length > 0 && a.worse !== null), [editing, setEditing] = useState(!settled), folded = settled && !editing;
  const said = a.areas.length ? `${cap(areaPhrase(a.areas))}. ${a.worse === 'no' ? 'Not new or getting worse.' : a.worse === 'yes' ? 'New, severe or getting worse.' : 'Not sure if it is getting worse.'}` : 'Nothing to be careful with.';
  return (
    <>
      <Head title="Anything to be careful with?" sub={folded ? undefined : 'It changes which movements you get. Choose any that apply, or skip.'} help={<Help about="why this is asked" testID="purpose-help-careful" onPress={() => p.open({ title: 'Why Form asks', body: ['A sore knee and a sore shoulder need different versions of a movement. Your answer is used for that and nothing else, and you can change it at any time.', 'Form cannot assess symptoms. If you are unsure, contact a clinician.'], facts: ['screening', 'joints'] })} />} />
      {folded ? <View style={s.between}><Txt as="heading" style={s.shrink}>{said}</Txt><TextButton label="Change" onPress={() => setEditing(true)} testID="purpose-careful-change" /></View> : (
        <>
          <View style={s.wrapRow}>
            {AREAS.map((x) => <Chip key={x.id} label={x.label} on={a.areas.includes(x.id)} onPress={() => { const areas = toggle(a.areas, x.id); p.change({ areas, areasSaid: null, worse: areas.length ? a.worse : null }); }} testID={`purpose-area-${x.id}`} />)}
            <Chip label="None" on={a.areasSaid === 'none'} onPress={() => { p.change({ areas: [], worse: null, areasSaid: 'none' }, 'careful', a.areas.length ? 'Your areas were cleared.' : undefined); setEditing(false); }} testID="purpose-area-none" />
          </View>
          {a.areas.length ? <View style={l.gap8}><Txt as="strong">Is any of it new, severe or getting worse?</Txt><Segments label="New, severe or getting worse" testID="purpose-worse" options={TRI} value={a.worse} onChange={(worse) => { p.change({ worse }); setEditing(false); }} /></View> : null}
        </>
      )}
      <Undo p={p} where="careful" />
      {a.areas.length && a.worse ? (
        <Thread id={`${a.areas.join()}${a.worse}`} testID="purpose-reply">
          {paused(a) ? <><Txt as="strong">New, severe or worsening pain should be checked by a clinician before you train it.</Txt><Txt tone="soft">{held.length ? `Until then Form leaves out ${list(held.map((x) => patternOf(x).plain))}, and uses no weights.` : 'Until then Form uses no weights.'}</Txt></>
            : <><Txt as="strong">{swaps.length ? `${swaps.join('. ')}.` : `Your workout already suits your ${areaPhrase(a.areas)}.`}</Txt>{a.areas.some((x) => x === 'knee' || x === 'hip') ? <><Txt tone="soft">If yours is osteoarthritis, major guidelines name exercise as core care. If you do not know the cause, ask a clinician.</Txt><Study p={p} title="Knees and hips" facts={['joints']} label="See the guidelines" /></> : null}</>}
        </Thread>
      ) : null}
      {folded ? (
        <View style={l.gap8}><Txt as="strong">Do you have a heart, kidney or metabolic condition such as diabetes, or chest pain, dizziness or unusual breathlessness with effort?</Txt>
          <Segments label="Health condition" testID="purpose-condition" options={TRI} value={a.condition === 'skipped' ? null : a.condition} onChange={(condition) => p.change({ condition })} />
          {a.condition === 'yes' || a.condition === 'unsure' ? <Thread id={a.condition}><Txt>Check with your clinician before your first workout. You can finish setting up now, and Form asks again before you start.</Txt></Thread> : <TextButton label={a.condition === 'skipped' ? 'Left unanswered' : 'Rather not say'} onPress={() => p.change({ condition: 'skipped' })} testID="purpose-condition-skip" />}
        </View>
      ) : null}
      <TextButton label="When to get urgent care" onPress={p.onUrgent} testID="purpose-urgent" />
    </>
  );
}

/* ---------------- about ---------------- */

const KG = 0.45359237;
export function About(p: StepProps) {
  const { a } = p, { g } = useSkin(), step = a.unit === 'lb' ? 5 : 2, start = a.unit === 'lb' ? 160 : 72;
  const setWeight = (weight: number) => p.change({ weight: Math.max(step * 12, Math.min(a.unit === 'lb' ? 600 : 270, Math.round(weight))) });
  const unit = (to: 'lb' | 'kg') => { if (to !== a.unit) p.change({ unit: to, weight: a.weight ? (to === 'kg' ? a.weight * KG : a.weight / KG) : null }); };
  return (
    <>
      <Head title="Two details, only if you like" sub="Each has one use. Form does not ask your height or sex, because nothing in this plan uses them." />
      <View style={l.gap8}><Txt as="strong">Your age</Txt><Segments label="Age" testID="purpose-age" options={AGES} value={a.age} onChange={(age) => p.change({ age })} /></View>
      {a.age ? (
        <Thread id={a.age} testID="purpose-reply">
          <Txt as="strong">Your warm-up is {warmUp(a)} minutes.</Txt>
          <Txt tone="soft">{a.age === '65' || a.age === '75' ? `${a.minutes === 10 ? 'It is short because your workout is short.' : 'The extra time is Form’s own choice.'} The training itself is not held back: adults over 85 gained strength as well as people aged 65 to 75 in one supervised trial.` : 'That is Form’s own choice. Nothing else in the plan changes with your age.'}</Txt>
          {a.age === '35' || a.age === '45' ? null : <Study p={p} title="Strength and age" facts={a.age === '55' ? ['fifty'] : ['eighty', 'fifty']} label={a.age === '55' ? 'Strength after 50' : 'See the studies'} />}
        </Thread>
      ) : null}
      <View style={l.gap8}>
        <Txt as="strong">Your weight</Txt>
        <View style={[s.row, s.wrap]}>
          {a.weight ? (
            <View style={[l.stepper, { backgroundColor: g.rest }]}>
              <Tap onPress={() => setWeight((a.weight ?? start) - step)} accessibilityLabel={`${step} ${a.unit} less`} testID="purpose-weight-less" style={s.round}><Glyph name="minus" size="notice" color={g.ink} /></Tap>
              <Txt as="heading" testID="purpose-weight" live>{Math.round(a.weight)} {a.unit}</Txt>
              <Tap onPress={() => setWeight((a.weight ?? start) + step)} accessibilityLabel={`${step} ${a.unit} more`} testID="purpose-weight-more" style={s.round}><Glyph name="plus" size="notice" color={g.ink} /></Tap>
            </View>
          ) : <Chip label="Add weight" on={false} onPress={() => setWeight(start)} testID="purpose-weight-add" />}
          <View style={l.units}><Segments label="Unit" testID="purpose-unit" options={[{ id: 'lb', label: 'lb' }, { id: 'kg', label: 'kg' }]} value={a.unit} onChange={unit} /></View>
        </View>
        <Txt as="small" tone="soft">{a.weight ? `Bodyweight movements now count toward your total weight lifted, using ${Math.round(a.weight)} ${a.unit}.` : 'Used only to count bodyweight movements in your total weight lifted.'}</Txt>
        {a.weight ? <TextButton label="Leave it out" onPress={() => p.change({ weight: null }, 'about', 'Weight left out.')} testID="purpose-weight-clear" /> : null}
        <Undo p={p} where="about" />
      </View>
    </>
  );
}

/* ---------------- research ---------------- */

export function Research(p: StepProps) {
  const { a } = p, { g } = useSkin(), [open, setOpen] = useState<number | null>(0), n = a.days.length || 2;
  const all = !heldBack(a).length && !a.removed.length;
  const rules: readonly { title: string; study: string; facts: readonly FactId[]; plan: string }[] = [
    { title: 'Train the whole body', study: 'The World Health Organization recommends all major muscle groups on at least two days a week.', facts: ['who', 'overview'], plan: !all ? 'Some movements are left out for now, and the rest of the body is still trained.' : `Every workout has something for your legs, a push and a pull${n === 1 ? '. A second day is there when you want it' : `, on ${list(sortDays(a.days).map((d) => DAY_NAMES[d])) || 'the days you choose'}`}.` },
    { title: 'Stop a little early', study: 'Over eight weeks, eighteen trained adults grew about as much thigh muscle that way as by going until they could not.', facts: ['shortOfFailure'], plan: `${setsFor(a) === 1 ? 'Each movement has one set' : `Most movements have ${setsFor(a)} sets`}, and you stop each set with one or two repetitions left.` },
    { title: 'Keep the range comfortable', study: 'Across 55 studies, training with a load through a full range improved range of motion about as much as stretching did.', facts: ['mobility'], plan: 'Go as far as is comfortable, and let it grow over the weeks.' },
    { title: 'Keep what you enjoy', study: 'Among 250 new gym members, enjoyment best predicted who was still training after a year. It is a link, not a cause.', facts: ['enjoy'], plan: 'You can leave out any movement, and swap those that have another version.' },
    { title: 'A missed week is fine', study: 'In one trial, adults around age 32 who stopped for ten weeks caught up with those who never stopped.', facts: ['break', 'habit'], plan: 'Nothing resets. The next workout waits until you are back.' },
  ];
  return (
    <>
      <Head title="Where your plan comes from" sub="Built from published research. Open a rule to see how a study becomes a choice." />
      <View style={l.choices}>
        {rules.map((r, i) => (
          <View key={r.title}>
            <Tap onPress={() => setOpen(open === i ? null : i)} accessibilityState={{ expanded: open === i }} aria-expanded={open === i} testID={`purpose-rule-${i}`} style={l.rule}><Txt as="heading" style={s.grow} tone={open === i || open === null ? 'ink' : 'soft'}>{r.title}</Txt><Glyph name={open === i ? 'chevron-up' : 'chevron-down'} size="inline" color={g.accent} /></Tap>
            {open === i ? <Settle><Txt tone="soft">{r.study}</Txt><Txt as="strong" style={l.top8}>In your plan: {r.plan.charAt(0).toLowerCase() + r.plan.slice(1)}</Txt><Study p={p} title={r.title} facts={r.facts} label="Open the source" /></Settle> : null}
          </View>
        ))}
        <Tap onPress={() => p.open({ title: 'What Form does not know or do', body: FORM_LIMITS })} testID="purpose-limits" style={l.rule}><Txt as="heading" tone="accent" style={s.grow}>What Form does not know</Txt><Glyph name="chevron-right" size="inline" color={g.accent} /></Tap>
      </View>
    </>
  );
}

/* ---------------- look ---------------- */

/** The same part of the plan in each look. Tapping a sample chooses it. */
function Sample({ look, p }: { look: Look; p: StepProps }) {
  const skin = useSkin(), on = p.a.look === look, first = buildWorkout(p.a)[0], easy = look === 'easier', base = skin.scale / (skin.easy ? EASIER_SCALE : 1);
  const own = { ...skin, easy, scale: base * (easy ? EASIER_SCALE : 1), g: easy ? easier(GROUNDS.look) : GROUNDS.look };
  return (
    <Tap onPress={() => p.change({ look })} testID={`purpose-look-${look}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={easy ? 'Easier to see. Larger text, stronger edges, plain background.' : 'Standard. Soft tones, regular text.'}
      style={[l.sample, { backgroundColor: easy ? own.g.base : GROUNDS.about.base }]}>
      <SkinProvider value={own}>
        <View style={s.between}><Txt as="heading">{easy ? 'Easier to see' : 'Standard'}</Txt><View style={[s.mark, { borderColor: own.g.accent }, on && { backgroundColor: own.g.accent }]}>{on ? <Glyph name="check" size="status" color={own.g.base} /> : null}</View></View>
        <Txt as="small" tone="soft">{easy ? 'Larger text, stronger edges' : 'Soft tones, regular text'}</Txt>
        <View style={[l.sampleRow, { backgroundColor: own.g.rest }, easy && { borderWidth: S.x2, borderColor: own.g.line }]}>
          <Txt as="strong">{first?.version.name ?? 'Your workout'}</Txt>{first ? <Txt as="small" tone="soft">{first.sets} {first.sets === 1 ? 'set' : 'sets'} of {first.version.reps}, {first.version.load}</Txt> : null}
          {first?.reason.kind === 'moment' ? <Txt as="small" tone="accent">For {momentOf(first.reason.moments[0]).short}</Txt> : null}
        </View>
      </SkinProvider>
    </Tap>
  );
}
export function LookStep(p: StepProps) {
  return (
    <>
      <Head title="Which is easier to read?" sub="Tap one. Everything changes with it, and you can change back at any time." />
      <View style={l.halves} accessibilityRole="radiogroup" accessibilityLabel="How the app looks"><Sample look="standard" p={p} /><Sample look="easier" p={p} /></View>
    </>
  );
}

export const l = StyleSheet.create({
  sample: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: S.gutter, paddingVertical: S.x24, gap: S.x4 }, halves: { flexGrow: 1, marginHorizontal: -S.gutter, marginBottom: -S.x24 }, sampleRow: { borderRadius: R.row, padding: S.x16, marginTop: S.x8 },
  head: { gap: S.x8 }, gap8: { gap: S.x8 }, gap16: { gap: S.x16 }, top8: { marginTop: S.x8 }, choices: { gap: S.x6 }, leads: { paddingVertical: S.x12 },
  moments: { gap: S.x2, marginRight: -S.gutter }, moment: { minHeight: S.x56, flexDirection: 'row', alignItems: 'center', gap: S.x16, paddingVertical: S.x8, paddingLeft: S.x12, paddingRight: S.gutter, marginLeft: -S.x12, borderTopLeftRadius: R.row, borderBottomLeftRadius: R.row },
  welcome: { flexGrow: 1, paddingHorizontal: S.gutter, paddingTop: S.x20, paddingBottom: S.x8 }, welcomeFoot: { paddingHorizontal: S.gutter, paddingTop: S.x8, paddingBottom: S.x8 }, center: { flexGrow: 1, justifyContent: 'center', gap: S.x20 }, ask: { marginTop: S.x8 }, centerRow: { alignItems: 'center' },
  stage: { marginHorizontal: -S.gutter, marginVertical: -S.x8 }, stageCap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', columnGap: S.x4, flexWrap: 'wrap', marginTop: -S.x12 }, play: { position: 'absolute', right: S.x12, bottom: 0 },
  days: { flexDirection: 'row', marginHorizontal: -S.x12 }, dayTarget: { flex: 1, paddingHorizontal: S.x2 }, day: { minHeight: S.dayTall, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' },
  lines: { gap: S.x10 }, line: { gap: S.x2 }, under: { paddingVertical: S.x12 }, aheadText: { minHeight: S.x64 + S.x40 },
  time: { height: S.target, justifyContent: 'center' }, timeTrack: { position: 'absolute', left: 0, right: 0, height: S.track, borderRadius: R.pill },
  knob: { position: 'absolute', width: S.grip, height: S.grip, borderRadius: R.pill, marginLeft: -S.grip / 2 }, stops: { flexDirection: 'row', justifyContent: 'space-between' }, stop: { flexGrow: 1, flexBasis: '25%', minHeight: S.target, justifyContent: 'center' }, stopLarge: { flexBasis: '50%' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: R.pill, gap: S.x8 }, units: { width: S.x64 * 2 + S.x8 },
  rule: { minHeight: S.target, flexDirection: 'row', alignItems: 'center', gap: S.x12, paddingVertical: S.x6 },
});
