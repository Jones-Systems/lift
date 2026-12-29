// The questions, and the screens between them that answer back.
import { useRef, useState, type ReactNode } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import type { FactId } from './facts';
import { FORM_LIMITS } from './facts';
import { FIGURE_CREDIT, MoveFigure } from './figure';
import { Button, Chip, Choice, Help, s, Segments, Settle, Tap, TextButton, Thread, Txt, UndoLine, useSkin, type OpenSheet } from './kit';
import {
  AGES, AREAS, areaPhrase, buildWorkout, DAY_LETTERS, DAY_NAMES, EASES, EXPERIENCES, hasNeighbors, heldBack, list, MAX_MOMENTS, MINUTES, momentOf, MOMENTS, MOVES_FOR, patternOf, paused, setsFor, sortDays, SPREAD,
  toggle, warmUp, type Answers, type Kit, type MomentId, type Place, type Tri,
} from './model';
import { R, S } from './tokens';

export type UndoState = Readonly<{ where: string; text: string }> | null;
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
  return (
    <View style={[s.grow, l.welcome]}>
      <Txt as="title">form</Txt>
      <View style={[s.grow, l.center]}>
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
      <Button label="Begin" onPress={p.next} testID="purpose-next" />
      <View style={l.centerRow}><TextButton center label="I already have an account" tone="ink" onPress={onAccount} testID="purpose-account" /></View>
    </View>
  );
}

/* ---------------- moments ---------------- */

const ORDER = ['First', 'Second', 'Third'];
export function Moments(p: StepProps) {
  const { a } = p, [full, setFull] = useState(false);
  const pick = (id: MomentId) => {
    if (!a.moments.includes(id) && a.moments.length >= MAX_MOMENTS) { setFull(true); return; }
    setFull(false); p.change({ moments: toggle(a.moments, id) });
  };
  return (
    <>
      <Head title="What should this be for?" sub={full ? 'Three is the most. Tap one of yours to let it go.' : 'Choose up to three. The first one leads.'} />
      <View style={l.moments}>
        {MOMENTS.map((m, i) => <Settle key={m.id} order={i}><MomentLine title={m.title} rank={a.moments.indexOf(m.id)} onPress={() => pick(m.id)} testID={`purpose-moment-${m.id}`} /></Settle>)}
      </View>
    </>
  );
}

/** A moment set as a line of type. A chosen one takes a band of colour that runs on to the edge of the page. */
function MomentLine({ title, rank, onPress, testID }: { title: string; rank: number; onPress: () => void; testID: string }) {
  const { g, easy } = useSkin(), on = rank >= 0;
  return (
    <Tap onPress={onPress} testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={on ? `${title}, ${ORDER[rank].toLowerCase()}` : title} style={[l.moment, on && { backgroundColor: g.chosen }, easy && !on && { borderColor: g.line, borderWidth: S.x2 }]}>
      <View style={[s.mark, { borderColor: on ? g.onChosen : g.soft }, on && { backgroundColor: g.onChosen }]}>{on ? <Txt as="smallStrong" color={g.chosen}>{rank + 1}</Txt> : null}</View>
      <Txt as="heading" color={on ? g.onChosen : g.ink} style={s.grow}>{title}</Txt>
    </Tap>
  );
}

/* ---------------- today ---------------- */

export function Today(p: StepProps) {
  const { a } = p, [last, setLast] = useState<MomentId>(() => [...a.moments].reverse().find((m) => a.today[m]) ?? a.moments[0]);
  const ease = a.today[last], lead = a.moments[0] === last;
  const reply = !ease ? null
    : ease === 'fine' ? 'Good. Form keeps it that way and puts the effort elsewhere.'
    : lead ? `Then it leads. The first movement for ${momentOf(last).short} gets an extra set in every workout longer than ten minutes.`
    : 'It now counts for more when Form chooses your movements.';
  return (
    <>
      <Head title="How is it for you today?" sub="Your own words are enough. It tells Form where to put the work." />
      {a.moments.map((id, i) => (
        <Settle key={id} order={i} style={l.gap8}>
          <View style={s.between}><Txt as="strong" style={s.shrink}>{momentOf(id).title}</Txt>
            {i ? <TextButton label="Put first" a11y={`Put ${momentOf(id).title} first`} testID={`purpose-first-${id}`} onPress={() => p.change({ moments: [id, ...a.moments.filter((x) => x !== id)] }, 'today', `${momentOf(id).title} now leads.`)} /> : <Txt as="small" tone="soft" style={l.leads}>Leads</Txt>}</View>
          <Segments label={momentOf(id).title} testID={`purpose-today-${id}`} options={EASES} value={a.today[id]} onChange={(e) => { setLast(id); p.change({ today: { ...a.today, [id]: e } }); }} />
        </Settle>
      ))}
      <Undo p={p} where="today" />
      {reply ? (
        <Thread id={`${last}${ease}`} testID="purpose-reply">
          <Txt>{reply}</Txt>
          {ease === 'fine' ? null : <><Txt tone="soft">You are not behind. In a US survey, about one adult in four met both the activity and the strength guidelines.</Txt><Study p={p} title="You are not behind" facts={['few']} label="See the survey" /></>}
        </Thread>
      ) : null}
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
  const m = momentOf(id), pattern = patternOf(m.asks[at][0]), version = pattern.versions.find((x) => x.figure) ?? pattern.versions[0];
  return (
    <>
      <Head title={`What ${m.short} takes`} help={<Help about="how moments become movements" testID="purpose-help-asks" onPress={() => p.open({ title: 'From a moment to a movement', body: ['Form looks at what a moment asks of your body and trains those same actions, a little at a time.', FORM_LIMITS[2]], facts: ['overview'] })} />} />
      <MomentTabs ids={a.moments} value={id} onChange={(x) => { setId(x); setAt(0); }} />
      <View style={l.stage}>
        {version.figure ? <MoveFigure move={version.figure} height={low ? S.figureSmall : S.figureTall} tone="deep" playing={playing} calm={calm} onToggle={() => setPlaying(!playing)} label={`A person doing: ${version.name}`} /> : null}
        <View style={l.stageCap}><Txt as="smallStrong">{version.name}</Txt><Tap accessibilityLabel={playing ? 'Pause the figure' : 'Play the figure'} onPress={() => setPlaying(!playing)} style={s.round} testID="purpose-figure-toggle"><Icon name={playing && !calm ? 'pause' : 'play'} size="inline" color={g.ink} /></Tap></View>
      </View>
      <Segments label="What it asks" testID="purpose-ask" value={at} onChange={setAt} options={m.asks.map(([x, ask], i) => ({ id: i, label: patternOf(x).short, a11y: `${patternOf(x).name}: ${ask}` }))} />
      <Thread id={`${id}${at}`}><Txt as="heading">{m.asks[at][1]}</Txt><Txt tone="soft">{patternOf(m.asks[at][0]).trains}, trained by movements like this one.</Txt></Thread>
      <Txt as="small" tone="soft">Drag the figure to turn it. {FIGURE_CREDIT}</Txt>
    </>
  );
}

/* ---------------- experience ---------------- */

const REPLY: Record<'new' | 'returning' | 'regular', { plan: string; study: string; fact: FactId; title: string }> = {
  new: { plan: 'You begin with two sets of most movements, and gentler versions of the harder ones.', study: 'It does not take much to begin. In the records of 14,690 gym members, one short session a week built roughly 30 to 50% more strength in the first year. That is what they saw, not a promise.', fact: 'once', title: 'One session a week' },
  returning: { plan: 'Start lighter than you remember. You begin with two sets of most movements.', study: 'Time away is not time lost. After ten weeks off, adults in one trial regained their strength quickly.', fact: 'break', title: 'After time away' },
  regular: { plan: 'You get a third set in workouts of 30 minutes or more.', study: 'You do not need to empty the tank. Stopping a repetition or two early grew muscle about as much in a small eight-week trial.', fact: 'shortOfFailure', title: 'How hard is hard enough' },
};
export function Experience(p: StepProps) {
  const { a } = p, r = a.experience ? REPLY[a.experience] : null;
  return (
    <>
      <Head title="How much strength training have you done?" />
      <View style={l.choices} accessibilityRole="radiogroup">{EXPERIENCES.map((e, i) => <Settle key={e.id} order={i}><Choice title={e.title} detail={e.detail} on={a.experience === e.id} onPress={() => p.change({ experience: e.id })} testID={`purpose-experience-${e.id}`} /></Settle>)}</View>
      {r ? <Thread id={a.experience ?? ''} testID="purpose-reply"><Txt as="strong">{r.plan}</Txt><Txt tone="soft" style={l.top8}>{r.study}</Txt><Study p={p} title={r.title} facts={[r.fact]} /></Thread> : null}
    </>
  );
}

/* ---------------- week ---------------- */

export function Week(p: StepProps) {
  const { a } = p, { g, easy } = useSkin(), days = sortDays(a.days), n = days.length, total = n * a.minutes;
  const hours = total < 60 ? `${total} minutes` : total % 60 ? `${Math.floor(total / 60)} h ${total % 60} min` : `${total / 60} ${total === 60 ? 'hour' : 'hours'}`;
  return (
    <>
      <Head title="Which days could hold a workout?" />
      <View style={l.days}>
        {DAY_LETTERS.map((d, i) => { const on = a.days.includes(i); return (
          <Tap key={DAY_NAMES[i]} accessibilityRole="checkbox" accessibilityLabel={DAY_NAMES[i]} accessibilityState={{ checked: on }} aria-checked={on} testID={`purpose-day-${i}`} onPress={() => p.change({ days: sortDays(toggle(a.days, i)) })} style={[l.day, { backgroundColor: on ? g.chosen : g.rest }, easy && { borderWidth: S.x2, borderColor: g.line }]}>
            <Txt as="heading" color={on ? g.onChosen : g.ink}>{d}</Txt>{on ? <Txt as="small" color={g.onChosenSoft}>{a.minutes}</Txt> : null}
          </Tap>); })}
      </View>
      <View style={l.gap8}><Txt as="smallStrong">Or let Form spread them</Txt><Segments label="Days a week" testID="purpose-spread" value={n && days.join() === SPREAD[n]?.join() ? n : null} options={[1, 2, 3, 4].map((x) => ({ id: x, label: x === 1 ? '1 day' : `${x} days` }))} onChange={(x) => p.change({ days: SPREAD[x] }, 'week', 'Days changed.')} /></View>
      <View style={l.gap8}><Txt as="smallStrong">Minutes each time</Txt><Segments label="Minutes each time" testID="purpose-minutes" value={a.minutes} options={MINUTES.map((x) => ({ id: x, label: String(x), a11y: `${x} minutes` }))} onChange={(minutes) => p.change({ minutes })} /></View>
      <Undo p={p} where="week" />
      {n ? (
        <Thread id={`${days.join()}${a.minutes}`} testID="purpose-reply">
          <Txt as="strong">{n === 1 ? 'One workout' : `${n} workouts`} a week, {hours} in all, {MOVES_FOR[a.minutes]} movements each.</Txt>
          <Txt tone="soft" style={l.top8}>
            {n === 1 ? 'Some is worth far more than none. The World Health Organization suggests two or more days, so a second is there when you want it.'
              : a.minutes === 10 ? 'Ten minutes is a real start. The World Health Organization suggests at least two days for all major muscle groups, and shorter workouts cover them over the week.'
              : hasNeighbors(days) ? 'Two days in a row is fine if that is your week. A day between them gives sore muscles more time.'
              : 'That fits the World Health Organization’s advice of two days or more. A missed day does not undo it.'}
          </Txt>
          <Study p={p} title="How often" facts={n === 1 ? ['who', 'some', 'once'] : a.minutes === 10 ? ['who', 'snacks'] : ['who', 'habit']} label="See the sources" />
        </Thread>
      ) : null}
    </>
  );
}

/* ---------------- place ---------------- */

const PLACES: readonly { id: Place; label: string }[] = [{ id: 'home', label: 'At home' }, { id: 'gym', label: 'At a gym' }, { id: 'both', label: 'Both' }];
const KIT: readonly { id: Kit; label: string }[] = [{ id: 'dumbbells', label: 'Dumbbells' }, { id: 'bands', label: 'Resistance bands' }];
export function PlaceStep(p: StepProps) {
  const { a } = p, plan = a.place ? buildWorkout(a) : [];
  return (
    <>
      <Head title="Where will you train, and with what?" />
      <Segments label="Place" testID="purpose-place" options={PLACES} value={a.place} onChange={(place) => p.change({ place })} />
      {a.place === 'home' ? (
        <View style={l.gap8}><Txt as="smallStrong">Anything at home? Leave it empty if not.</Txt><View style={s.wrapRow}>{KIT.map((k) => <Chip key={k.id} label={k.label} on={a.kit.includes(k.id)} onPress={() => p.change({ kit: toggle(a.kit, k.id) })} testID={`purpose-kit-${k.id}`} />)}</View></View>
      ) : null}
      {a.place ? (
        <Thread id={`${a.place}${a.kit.join()}`} testID="purpose-reply">
          <Txt as="strong">{a.place === 'home' && !a.kit.length ? 'A chair, a wall and a counter are enough.' : 'This is your workout so far.'}</Txt>
          <View style={l.lines}>{plan.map((x, i) => <Settle key={x.version.id} order={i}><View style={s.between}><Txt style={s.shrink}>{x.version.name}</Txt><Txt as="small" tone="soft">{x.version.needs === 'none' ? x.version.load : x.version.needs}</Txt></View></Settle>)}</View>
          <Txt as="small" tone="soft">{a.moments[0] ? `Chosen for ${momentOf(a.moments[0]).short} first. ` : ''}You can swap any of them later.</Txt>
        </Thread>
      ) : null}
    </>
  );
}

/* ---------------- what to expect ---------------- */

const STAGES: readonly { label: string; name: string; feel: string; facts: readonly FactId[]; studies: string }[] = [
  { label: 'First workouts', name: 'The first workouts', feel: 'Expect it to feel new, and a little clumsy. Some soreness a day or two later is common and usually passes in a few days.', facts: ['safety'], studies: 'Across 378 trials, exercise did not raise the risk of serious harm. Minor complaints were somewhat more common.' },
  { label: 'First weeks', name: 'The first weeks', feel: 'The movements come first: you stop thinking about where your feet go. Bigger changes usually take longer.', facts: ['habit', 'enjoy'], studies: 'Habits took about two months to settle, with a range from 18 to 254 days. A missed day did not set people back.' },
  { label: 'Months', name: 'After a few months', feel: 'This is where many studies measure a gain in strength. Some people gain a lot, some very little.', facts: ['range', 'fifty', 'eighty'], studies: 'On one 12-week program, gains ran from 0% to 250%. In pooled trials, adults over 50 got 24 to 33% stronger, mostly with supervision.' },
  { label: 'Later', name: 'Later on', feel: 'It becomes part of the week. Holidays, colds and busy months will interrupt it, and that is fine.', facts: ['break', 'keepMoving'], studies: 'After ten weeks off, adults in one trial regained strength quickly and finished level with those who never stopped.' },
];
export function Ahead(p: StepProps) {
  const { a } = p, [id, setId] = useState(a.moments[0]), [at, setAt] = useState(0), stage = STAGES[at], m = momentOf(id);
  const move = (i: number) => { setAt(i); p.onShift(i / (STAGES.length - 1)); };
  return (
    <>
      <Head title="What life could look like" />
      <MomentTabs ids={a.moments} value={id} onChange={setId} />
      <TimeLine at={at} onMove={move} />
      <Settle key={`${id}${at}`} style={l.aheadText}><Txt as="title" testID="purpose-ahead">{m.ahead[at]}</Txt></Settle>
      <Thread id={String(at)}>
        <Txt>{stage.feel}</Txt>
        <Txt tone="soft" style={l.top8}>{stage.studies}</Txt>
        <Study p={p} title={stage.name} facts={stage.facts} label="See the studies" />
      </Thread>
      <Txt as="small" tone="soft">What may happen, not a promise from Form. People differ a great deal.</Txt>
    </>
  );
}
/** Drag along it or tap a time. The knob goes to the nearest stop. */
function TimeLine({ at, onMove }: { at: number; onMove: (i: number) => void }) {
  const { g, large } = useSkin(), width = useRef(1), last = STAGES.length - 1, now = useRef(at), send = useRef(onMove); now.current = at; send.current = onMove;
  const start = useRef(0);
  const to = (x: number) => { const i = Math.max(0, Math.min(last, Math.round((x / width.current) * last))); if (i !== now.current) send.current(i); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, d) => Math.abs(d.dx) > Math.abs(d.dy), onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { start.current = e.nativeEvent.locationX; to(start.current); }, onPanResponderMove: (_, d) => to(start.current + d.dx),
  })).current;
  return (
    <View>
      <View {...pan.panHandlers} onLayout={(e) => { width.current = Math.max(1, e.nativeEvent.layout.width); }} style={l.time} testID="purpose-time" accessible accessibilityRole="adjustable" accessibilityLabel="Time" accessibilityValue={{ text: STAGES[at].name }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onMove(Math.max(0, Math.min(last, at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}>
        <View pointerEvents="none" style={[l.timeTrack, { backgroundColor: g.line }]} />
        <View pointerEvents="none" style={[l.timeTrack, l.timeFill, { backgroundColor: g.accent, right: `${100 - (at / last) * 100}%` }]} />
        <View pointerEvents="none" style={[l.knob, { backgroundColor: g.accent, left: `${(at / last) * 100}%` }]} />
      </View>
      <View style={[l.stops, large && s.wrap]}>{STAGES.map((x, i) => <Tap key={x.label} onPress={() => onMove(i)} testID={`purpose-stage-${i}`} accessibilityState={{ selected: i === at }} style={[l.stop, large && l.stopLarge]}><Txt as={i === at ? 'smallStrong' : 'small'} tone={i === at ? 'ink' : 'soft'}>{x.label}</Txt></Tap>)}</View>
    </View>
  );
}

/* ---------------- careful ---------------- */

const TRI: readonly { id: Tri; label: string }[] = [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }, { id: 'unsure', label: 'Not sure' }];
export function Careful(p: StepProps) {
  const { a } = p, bare = buildWorkout({ ...a, areas: [], worse: null }), plan = buildWorkout(a), held = heldBack(a);
  const swaps = plan.flatMap((x) => { const was = bare.find((y) => y.pattern.id === x.pattern.id); return was && was.version.id !== x.version.id ? [`${was.version.name} becomes ${x.version.name.toLowerCase()}`] : []; });
  return (
    <>
      <Head title="Anything to be careful with?" sub="It changes which movements you get. Choose any that apply, or skip." help={<Help about="why this is asked" testID="purpose-help-careful" onPress={() => p.open({ title: 'Why Form asks', body: ['A sore knee and a sore shoulder need different versions of a movement. Your answer is used for that and nothing else, and you can change it at any time.', 'Form cannot assess symptoms. If you are unsure, contact a clinician.'], facts: ['screening', 'joints'] })} />} />
      <View style={s.wrapRow}>
        {AREAS.map((x) => <Chip key={x.id} label={x.label} on={a.areas.includes(x.id)} onPress={() => { const areas = toggle(a.areas, x.id); p.change({ areas, areasSaid: null, worse: areas.length ? a.worse : null }); }} testID={`purpose-area-${x.id}`} />)}
        <Chip label="None" on={a.areasSaid === 'none'} onPress={() => p.change({ areas: [], worse: null, areasSaid: 'none' })} testID="purpose-area-none" />
      </View>
      {a.areas.length ? <View style={l.gap8}><Txt as="strong">Is any of it new, severe or getting worse?</Txt><Segments label="New, severe or getting worse" testID="purpose-worse" options={TRI} value={a.worse} onChange={(worse) => p.change({ worse })} /></View> : null}
      {a.areas.length && a.worse ? (
        <Thread id={`${a.areas.join()}${a.worse}`} testID="purpose-reply">
          {paused(a) ? <><Txt as="strong">New, severe or worsening pain should be checked by a clinician before you train it.</Txt><Txt tone="soft">{held.length ? `Until then Form leaves out ${list(held.map((x) => patternOf(x).name.toLowerCase()))}, which load your ${areaPhrase(a.areas)}.` : 'Go gently until then.'}</Txt></>
            : <><Txt as="strong">{swaps.length ? `${swaps.join('. ')}.` : `Your workout already suits your ${areaPhrase(a.areas)}.`}</Txt>{a.areas.some((x) => x === 'knee' || x === 'hip') ? <><Txt tone="soft">Exercise is core care in major guidelines for knee and hip osteoarthritis.</Txt><Study p={p} title="Knees and hips" facts={['joints']} label="See the guidelines" /></> : null}</>}
        </Thread>
      ) : null}
      {a.areas.length || a.areasSaid ? (
        <View style={l.gap8}><Txt as="strong">Do you have a heart, kidney or metabolic condition such as diabetes, or chest pain, dizziness or unusual breathlessness with effort?</Txt>
          <Segments label="Health condition" testID="purpose-condition" options={TRI} value={a.condition === 'skipped' ? null : a.condition} onChange={(condition) => p.change({ condition })} />
          {a.condition === 'yes' || a.condition === 'unsure' ? <Thread id={a.condition}><Txt>Check with your clinician before your first workout. You can finish setting up now, and Form will remind you before you start.</Txt></Thread> : null}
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
  const setWeight = (weight: number) => p.change({ weight: Math.max(step * 12, Math.min(a.unit === 'lb' ? 600 : 270, weight)) });
  const unit = (to: 'lb' | 'kg') => { if (to !== a.unit) p.change({ unit: to, weight: a.weight ? Math.round(to === 'kg' ? a.weight * KG : a.weight / KG) : null }); };
  return (
    <>
      <Head title="Two details, only if you like" sub="Each has one use. Form does not ask your height or sex, because nothing in this plan uses them." />
      <View style={l.gap8}><Txt as="strong">Your age</Txt><Segments label="Age" testID="purpose-age" options={AGES} value={a.age} onChange={(age) => p.change({ age })} /></View>
      {a.age ? (
        <Thread id={a.age} testID="purpose-reply">
          <Txt as="strong">Your warm-up is {warmUp(a)} minutes.</Txt>
          <Txt tone="soft">{a.age === '65' || a.age === '75' ? 'A longer warm-up is Form’s own choice. The training is not held back: adults over 85 gained strength as well as people aged 65 to 75 in one supervised trial.' : a.age === '55' ? 'In pooled trials, mostly supervised, adults aged 50 and over got 24 to 33% stronger with resistance training.' : 'Nothing else in the plan changes with your age.'}</Txt>
          {a.age === '35' || a.age === '45' ? null : <Study p={p} title="Strength and age" facts={a.age === '55' ? ['fifty'] : ['eighty', 'fifty']} label="See the studies" />}
        </Thread>
      ) : null}
      <View style={l.gap8}>
        <Txt as="strong">Your weight</Txt>
        <View style={[s.row, s.wrap]}>
          {a.weight ? (
            <View style={[l.stepper, { backgroundColor: g.rest }]}>
              <Tap onPress={() => setWeight((a.weight ?? start) - step)} accessibilityLabel={`${step} ${a.unit} less`} testID="purpose-weight-less" style={s.round}><Icon name="minus" size="notice" color={g.ink} /></Tap>
              <Txt as="heading" testID="purpose-weight" live>{a.weight} {a.unit}</Txt>
              <Tap onPress={() => setWeight((a.weight ?? start) + step)} accessibilityLabel={`${step} ${a.unit} more`} testID="purpose-weight-more" style={s.round}><Icon name="plus" size="notice" color={g.ink} /></Tap>
            </View>
          ) : <Chip label="Add weight" on={false} onPress={() => setWeight(start)} testID="purpose-weight-add" />}
          <View style={l.units}><Segments label="Unit" testID="purpose-unit" options={[{ id: 'lb', label: 'lb' }, { id: 'kg', label: 'kg' }]} value={a.unit} onChange={unit} /></View>
        </View>
        <Txt as="small" tone="soft">{a.weight ? `Bodyweight movements now count toward your total weight lifted, using ${a.weight} ${a.unit}.` : 'Used only to count bodyweight movements in your total weight lifted.'}</Txt>
        {a.weight ? <TextButton label="Leave it out" onPress={() => p.change({ weight: null }, 'about', 'Weight left out.')} testID="purpose-weight-clear" /> : null}
        <Undo p={p} where="about" />
      </View>
    </>
  );
}

/* ---------------- research ---------------- */

export function Research(p: StepProps) {
  const { a } = p, { g } = useSkin(), [open, setOpen] = useState<number | null>(0), n = a.days.length || 2;
  const rules: readonly { title: string; study: string; facts: readonly FactId[]; plan: string }[] = [
    { title: 'Train the whole body', study: 'The World Health Organization recommends all major muscle groups on at least two days a week.', facts: ['who', 'overview'], plan: heldBack(a).length ? 'What your pain rules out for now is left out, and the rest of the body is still trained.' : `Every workout has something for your legs, a push and a pull${n === 1 ? '. A second day is there when you want it' : `, on ${list(sortDays(a.days).map((d) => DAY_NAMES[d])) || 'the days you choose'}`}.` },
    { title: 'Stop a little early', study: 'Eighteen trained adults grew about as much muscle that way as by going until they could not.', facts: ['shortOfFailure'], plan: `You do ${setsFor(a) === 1 ? 'one set' : `${setsFor(a)} sets`} of each movement and stop each one before it becomes a struggle.` },
    { title: 'Use a full, easy range', study: 'Resistance training improved range of motion about as much as stretching did, across 55 studies.', facts: ['mobility'], plan: 'Every movement says how far to go, and a smaller range is always allowed.' },
    { title: 'Keep what you enjoy', study: 'Enjoyment best predicted who was still training after a year.', facts: ['enjoy'], plan: 'You can swap or leave out any movement on the next pages.' },
    { title: 'A missed week is fine', study: 'People regained strength quickly after ten weeks away, and one missed day did not break a habit.', facts: ['break', 'habit'], plan: 'Nothing resets. The next workout waits until you are back.' },
  ];
  return (
    <>
      <Head title="Where your plan comes from" sub="Built from published research. Open a rule to see how a study becomes a choice." />
      <View style={l.choices}>
        {rules.map((r, i) => (
          <View key={r.title}>
            <Tap onPress={() => setOpen(open === i ? null : i)} accessibilityState={{ expanded: open === i }} aria-expanded={open === i} testID={`purpose-rule-${i}`} style={l.rule}><Txt as="heading" style={s.grow} tone={open === i || open === null ? 'ink' : 'soft'}>{r.title}</Txt><Icon name={open === i ? 'chevron-up' : 'chevron-down'} size="inline" color={g.accent} /></Tap>
            {open === i ? <Thread id={String(i)}><Txt tone="soft">{r.study}</Txt><Txt as="strong" style={l.top8}>In your plan: {r.plan.charAt(0).toLowerCase() + r.plan.slice(1)}</Txt><Study p={p} title={r.title} facts={r.facts} label="Open the source" /></Thread> : null}
          </View>
        ))}
        <Tap onPress={() => p.open({ title: 'What Form does not know or do', body: FORM_LIMITS })} testID="purpose-limits" style={l.rule}><Txt as="heading" tone="accent" style={s.grow}>What Form does not know or do</Txt><Icon name="chevron-right" size="inline" color={g.accent} /></Tap>
      </View>
    </>
  );
}

/* ---------------- look ---------------- */

export function LookStep(p: StepProps) {
  const { a } = p, first = buildWorkout(a)[0];
  return (
    <>
      <Head title="Which is easier on your eyes?" sub="The whole app changes with it. You can change your mind in Settings." />
      <View style={l.choices} accessibilityRole="radiogroup">
        <Choice title="Standard" detail="Soft tones, regular text" on={a.look === 'standard'} onPress={() => p.change({ look: 'standard' })} testID="purpose-look-standard" />
        <Choice title="Easier to see" detail="Larger text, stronger edges, plain background" on={a.look === 'easier'} onPress={() => p.change({ look: 'easier' })} testID="purpose-look-easier" />
      </View>
      {first ? <Thread id={a.look}><Txt as="small" tone="soft">From your plan</Txt><Txt as="heading">{first.version.name}</Txt><Txt>{first.sets} sets of {first.version.reps}, {first.version.load}</Txt><Txt tone="accent">{first.reason.kind === 'moment' ? `For ${momentOf(first.reason.moments[0]).short}` : first.reason.text}</Txt></Thread> : null}
    </>
  );
}

export const l = StyleSheet.create({
  head: { gap: S.x8 }, gap8: { gap: S.x8 }, gap16: { gap: S.x16 }, top8: { marginTop: S.x8 }, choices: { gap: S.x6 }, leads: { paddingVertical: S.x12 },
  moments: { gap: S.x2, marginRight: -S.gutter }, moment: { minHeight: S.x56, flexDirection: 'row', alignItems: 'center', gap: S.x16, paddingVertical: S.x8, paddingLeft: S.x12, paddingRight: S.gutter, marginLeft: -S.x12, borderTopLeftRadius: R.row, borderBottomLeftRadius: R.row },
  welcome: { paddingHorizontal: S.gutter, paddingTop: S.x20, paddingBottom: S.x8 }, center: { justifyContent: 'center', gap: S.x20 }, ask: { marginTop: S.x8 }, centerRow: { alignItems: 'center' },
  stage: { marginHorizontal: -S.gutter, marginVertical: -S.x8 }, stageCap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.x4, marginTop: -S.x8 },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: S.x4 }, day: { flex: 1, minHeight: S.dayTall, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' },
  lines: { gap: S.x4, marginVertical: S.x8 }, aheadText: { minHeight: S.x64 + S.x40 },
  time: { height: S.target, justifyContent: 'center', marginHorizontal: S.x12 }, timeTrack: { position: 'absolute', left: 0, right: 0, height: S.track, borderRadius: R.pill }, timeFill: { left: 0 },
  knob: { position: 'absolute', width: S.grip, height: S.grip, borderRadius: R.pill, marginLeft: -S.grip / 2 }, stops: { flexDirection: 'row', justifyContent: 'space-between' }, stop: { minHeight: S.target, justifyContent: 'center' }, stopLarge: { minWidth: '50%' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: R.pill, gap: S.x8 }, units: { width: S.x64 * 2 + S.x8 },
  rule: { minHeight: S.target, flexDirection: 'row', alignItems: 'center', gap: S.x12, paddingVertical: S.x6 },
});
