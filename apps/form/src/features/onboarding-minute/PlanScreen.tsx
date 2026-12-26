// The honest first plan. The same sentence returns as the list of what the plan assumed: dashed words are still
// guesses, and tapping any word changes it right here while the workout underneath remakes itself.
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { Counter, LookSwitch } from './Counter';
import { MoveFigure } from './figure/MoveFigure';
import {
  areaPhrase, buildPlan, countLabel, describeChange, doseLabel, inSentence, LATER, loadLabel, movesText, needsCare, needsCheck, onFloor, stepLoad, tell, toolFor, upcoming, warmUp, whoFor,
  type Answers, type Draft, type Edits, type Field, type Kit, type LoadUnit, type Move, type Place, type Plan, type PlannedMove, type SetPlan, type Weekday, type Worsening,
} from './model';
import { CheckPad, OptionPad } from './Options';
import { BoiledScene } from './scene/Kettle';
import { Mug } from './scene/Mug';
import { Sky } from './scene/Sky';
import { WordRow } from './Sentence';
import { color, layout, radius, space, stroke, target } from './tokens';
import { HelpDot, MainButton, Pop, QuietButton, Rise, RoundButton, Sheet, Sink, T, Tap, Unfold, useLook, type Explain } from './ui';
import { CARE, GUESSES, REPS, URGENT } from './words';

const FIELDS: readonly Field[] = ['goal', 'experience', 'minutes', 'days', 'place', 'kit', 'ease'];

export function PlanScreen({ draft, edits, setEdits, unit, setUnit, firstDay, seconds, width, onTell, onWorsening, onExplain, onUrgent, onBack, onStart, onKeep, initialField, initialMove }: {
  draft: Draft; edits: Edits; setEdits: (edits: Edits) => void; unit: LoadUnit; setUnit: (unit: LoadUnit) => void; firstDay: number; seconds: number | null; width: number;
  onTell: <F extends Field>(field: F, value: Answers[F]) => void; onWorsening: (value: Worsening) => void;
  onExplain: (topic: Explain) => void; onUrgent: () => void; onBack: () => void; onStart: () => void; /** Puts the answers by when nothing should be trained yet. */ onKeep: () => void;
  initialField: Field | null; initialMove: number | null;
}) {
  const look = useLook();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [field, setField] = useState<Field | null>(initialField);
  const [hero, setHero] = useState<number>(layout.openArt);
  const scroll = useRef<ScrollView | null>(null);
  const spot = useRef({ row: 0, moves: 0, view: 0, care: 0, rows: {} as Record<number, number> });
  /** The tray that is on its way out, still drawn while it sinks. */
  const [leaving, setLeaving] = useState<Field | null>(null);
  /** The tray is on the follow-up about sore areas. */
  const [checking, setChecking] = useState(false);
  const asking = needsCheck(draft.answers);
  const [day, setDay] = useState(0);
  const [later, setLater] = useState(false);
  const plan = buildPlan(draft.answers, edits);
  const [open, setOpen] = useState<string | null>(initialMove === null ? null : plan.moves[initialMove]?.move.id ?? null);
  const guesses = FIELDS.filter((f) => !draft.told[f]).length;
  /** Guesses first, in the order they were when the plan opened, so nothing jumps while words are being changed. */
  const [order] = useState(() => [...FIELDS.filter((f) => !draft.told[f]), ...FIELDS.filter((f) => draft.told[f])]);
  const empty = !plan.moves.length;
  const change = useChange(plan);

  // A workout edited here stays edited; answers changed here remake everything the person has not touched.
  const change1 = <F extends Field>(f: F, value: Answers[F]) => { change.mark(buildPlan(tell(draft, f, value).answers, edits)); onTell(f, value); };
  const setSets = (move: Move, sets: readonly SetPlan[]) => setEdits({ ...edits, sets: { ...edits.sets, [move.id]: sets } });
  const worsening = (value: Worsening) => { change.mark(buildPlan({ ...draft.answers, worsening: value }, edits)); onWorsening(value); };
  const to = (y: number) => scroll.current?.scrollTo({ y: Math.max(0, y), animated: !look.still });
  const swap = (from: PlannedMove, next: Move, row: number) => {
    setEdits({ ...edits, swaps: { ...edits.swaps, [from.slot]: next.id } });
    setOpen(next.id);
    to(spot.current.moves + layout.hill + (spot.current.rows[row] ?? 0) - space.s24);
  };

  // The picture shares its row with the headline, so the assumptions and the first moves share the first screen.
  const heroWidth = Math.min(width, layout.maxWidth) * (look.large ? 0.9 : 0.56);
  const shown = Math.min(day, draft.answers.days - 1);
  const days = upcoming(draft.answers.days, new Date().getDay() as Weekday, firstDay);
  const warm = warmUp(draft.answers);

  // The tray takes the bottom of the screen, so the word being changed is brought into what is left above it.
  // A sore area has one follow-up, and nothing else happens until it is answered: not another word, not the workout.
  const ask = () => { setField('ease'); setChecking(true); };
  const close = () => { setLeaving(field); setField(null); };
  const pick = (f: Field) => {
    if (asking) { ask(); return; }
    if (field === f) { close(); return; }
    setLeaving(null);
    setChecking(false);
    change.quiet();
    setField(f);
  };
  const reach = () => {
    if (!field) return;
    to(spot.current.row - space.s48);
  };
  const done = () => {
    if (asking) { ask(); return; }
    close();
    if (field === 'ease' && needsCare(draft.answers)) to(spot.current.care - space.s24);
    else if (change.fresh.length) to(spot.current.moves - space.s24);
  };
  const tray = field ?? leaving;
  // Escape puts the tray away, as it does a sheet; an open follow-up stays.
  const escape = useRef(() => {});
  useEffect(() => { escape.current = () => { if (field) (asking ? ask : close)(); }; });
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const onKey = (e: { key: string }) => { if (e.key === 'Escape') escape.current(); };
    globalThis.addEventListener?.('keydown', onKey as never);
    return () => globalThis.removeEventListener?.('keydown', onKey as never);
  }, []);
  // Opened straight at one move, for a reviewer: bring it into view once everything has its place.
  useEffect(() => {
    if (initialMove === null) return undefined;
    const timer = setTimeout(() => scroll.current?.scrollTo({ y: spot.current.moves + layout.hill + (spot.current.rows[initialMove] ?? 0) - space.s24, animated: false }), 120);
    return () => clearTimeout(timer);
  }, [initialMove]);
  return (
    <View style={[s.fill, { backgroundColor: look.cream }]} testID="minute-plan">
      <ScrollView ref={scroll} style={s.fill} contentContainerStyle={{ paddingBottom: space.s32 }} showsVerticalScrollIndicator={false}
        onLayout={(e) => { spot.current.view = e.nativeEvent.layout.height; reach(); }}>
        <View onLayout={(e) => setHero(e.nativeEvent.layout.height)}>
          {/* Drawn taller than its frame and cropped by it, so the headline has sky behind it and never the hills. */}
          <View style={[StyleSheet.absoluteFill, s.crop]}><Sky stage={3} width={width} height={hero * layout.heroCrop} still={look.still} plain={look.easy} /></View>
          <View style={s.curve}><Counter width={width}><View /></Counter></View>
          <View style={[s.top, { paddingTop: insets.top + space.s8 }]}>
            <RoundButton icon="arrow-left" label="Back" onPress={onBack} testID="minute-back" />
            <View style={s.dots} accessible accessibilityLabel="All four steps done">
              {[0, 1, 2, 3].map((i) => <Rise key={i} order={i} from={space.s8}><View style={[s.dot, { backgroundColor: look.ink }]} /></Rise>)}
            </View>
            <LookSwitch />
          </View>
          {/* In front of the bar: the kettle passes over the button as it pours, and the button still works. */}
          <View style={[s.hero, look.large && s.heroStack]} pointerEvents="box-none">
            <View style={look.large ? undefined : s.fill}>
              <T role={width < layout.narrow ? 'question' : 'title'} accessibilityRole="header">Your first plan</T>
              <T role="smallStrong">{empty ? 'Care comes first.' : seconds !== null && seconds < 180 ? `Ready in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.` : 'Ready when you are.'}</T>
            </View>
            <View style={s.boiled} pointerEvents="none"><BoiledScene width={heroWidth} still={look.still} /></View>
          </View>
        </View>

        {needsCare(draft.answers) ? <View style={s.block} onLayout={(e) => { spot.current.care = e.nativeEvent.layout.y; }}><CareNote answers={draft.answers} onUrgent={onUrgent} /></View> : null}

        <Rise order={0} style={[s.block, !needsCare(draft.answers) && s.tuck]}>
          {empty ? (
            <>
              <T role="question" accessibilityRole="header">{CARE.allTitle}</T>
              <T role="body">{CARE.all}</T>
            </>
          ) : (
            <>
              <View style={s.row}>
                <T role="question" accessibilityRole="header" style={s.shrink}>{plan.name}</T>
                <Pop when={plan.minutes}><T role="option" tint={look.easy ? look.ink : color.action}>{`about ${plan.minutes} min`}</T></Pop>
              </View>
              <T role="body" soft>{plan.reason}</T>
            </>
          )}
          {plan.gentle && !empty ? <Pop when={plan.gentle}><T role="bodyStrong" tint={look.easy ? look.ink : color.leaf}>{plan.gentle}</T></Pop> : null}
          {plan.shorter ? <T role="body" soft>{plan.shorter}</T> : null}
        </Rise>

        {/* What it was made from, guesses first, every word still tappable. One row, so the workout itself comes into view. */}
        <View onLayout={(e) => { spot.current.row = e.nativeEvent.layout.y; }} style={s.made}>
          <View style={s.note}>
            <T role="small" soft style={s.shrink}>{madeFrom(FIELDS.length - guesses, guesses)}</T>
            <HelpDot topic={GUESSES} onOpen={onExplain} />
          </View>
          <WordRow testID="minute-assumptions" draft={draft} order={order} active={field} onPick={pick} />
        </View>

        {empty ? null : (
          <>
        {/* The moves are stops along a path through the hills, not rows in a list. */}
        <View onLayout={(e) => { spot.current.moves = e.nativeEvent.layout.y; }}>
          <Hill width={width} from={look.cream} to={look.easy ? look.cream : color.leafSoft} />
          <View style={[s.moves, { backgroundColor: look.easy ? look.cream : color.leafSoft }]}>
            <View style={s.warm}>
              <View style={[s.start, { backgroundColor: look.easy ? look.ink : color.white }]} />
              <T role="body" style={s.fill}><T role="bodyStrong">{`${warm.name}, `}</T>{`${warm.minutes} minutes`}</T>
            </View>
            {plan.moves.map((p, i) => (
              <View key={p.move.id} onLayout={(e) => { spot.current.rows[i] = e.nativeEvent.layout.y; }}><Rise order={i + 1}>
                <MoveRow planned={p} kit={draft.answers.kit} place={draft.answers.place} index={i} last={i === plan.moves.length - 1} open={open === p.move.id} fresh={change.fresh.includes(p.move.id)} unit={unit} setUnit={setUnit}
                  onToggle={() => { change.seen(p.move.id); setOpen((now) => (now === p.move.id ? null : p.move.id)); }} onSets={(sets) => setSets(p.move, sets)}
                  onSwap={(next) => swap(p, next, i)} onExplain={onExplain} />
              </Rise></View>
            ))}
          </View>
          <Hill width={width} from={look.easy ? look.cream : color.leafSoft} to={look.cream} />
        </View>

        <View style={s.block}>
          <T role="question" accessibilityRole="header">Coming up</T>
          <View style={s.week} accessibilityRole="tablist">
            {days.map((d, i) => (
              <Tap key={d.offset} testID={`minute-day-${i}`} accessibilityRole="tab" accessibilityState={{ selected: shown === i }} accessibilityLabel={`${d.label}, workout ${plan.second && i % 2 ? 'two' : 'one'}`}
                onPress={() => setDay(i)} style={s.day}>
                <Mug size={Math.min(layout.mug + space.s8, (Math.min(width, layout.maxWidth) - layout.gutter * 2) / days.length - space.s6)} full={i === shown} still={look.still} />
              </Tap>
            ))}
          </View>
          <View style={[s.shelf, { backgroundColor: look.easy ? look.ink : color.wood }]} />
          <View style={s.week}>
            {days.map((d, i) => <View key={d.offset} style={s.day}><T role={i === shown ? 'smallStrong' : 'small'} center>{days.length > 4 ? d.label.slice(0, d.offset > 1 ? 3 : 8) : d.label}</T></View>)}
          </View>
          <Pop when={shown}><T role="body"><T role="bodyStrong">{`Workout ${plan.second && shown % 2 ? 'two' : 'one'}: `}</T>{listOf(plan.second && shown % 2 ? plan.second : plan.moves.map((m) => m.move))}</T></Pop>
          <T role="body" soft>{days.length === 1 ? 'One workout a week, on whichever day suits.'
            : plan.second ? 'Two workouts that take turns. We change them as you go.' : 'The same workout each time to begin with, so it gets familiar. We change it as you go.'}</T>
        </View>
          </>
        )}

        <View style={s.block}>
          <Tap testID="minute-later" accessibilityRole="button" accessibilityState={{ expanded: later }} onPress={() => setLater((l) => !l)} style={s.laterHead}>
            <T role="question" style={s.fill}>What we didn’t ask</T>
            <Icon name={later ? 'chevron-up' : 'chevron-down'} size="nav" color={look.ink} />
          </Tap>
          {later ? LATER.map((l, i) => (
            <Rise key={l.ask} order={i} from={space.s8} style={s.laterRow}>
              <View style={[s.laterDot, { backgroundColor: color.sky[1][1] }]} />
              <View style={s.fill}><T role="bodyStrong">{l.ask}</T><T role="body" soft>{l.when}</T></View>
            </Rise>
          )) : <T role="body" soft>Height, weight, reminders, an account. We’ll ask when they matter, not before.</T>}
          <T role="small" soft>General fitness guidance, not medical advice. If something hurts, stop and swap it.</T>
        </View>
      </ScrollView>
      {field ? null : (
        <View style={[s.foot, { backgroundColor: look.cream, paddingBottom: insets.bottom + space.s14 }]}>
          {empty ? <MainButton label="Keep my answers" onPress={onKeep} testID="minute-keep" />
            : <MainButton label={look.large ? 'See workout' : 'See workout one'} hint="Shows what’s in it. Nothing starts yet." onPress={asking ? ask : onStart} testID="minute-see-workout" />}
        </View>
      )}
      {tray ? (
        <Sink gone={!field} onGone={() => setLeaving(null)}>
        <Rise from={space.s32} style={[s.tray, { backgroundColor: look.easy ? look.cream : color.white, borderColor: look.edge, paddingBottom: insets.bottom + space.s12 }]}>
          <ScrollView key={checking ? 'check' : tray} style={{ maxHeight: windowHeight * (windowHeight < layout.shortWindow ? 0.44 : 0.5) }} contentContainerStyle={s.trayBody} showsVerticalScrollIndicator={false}>
            {tray === 'ease' && checking ? <CheckPad field="ease" draft={draft} onTell={change1} onWorsening={worsening} onExplain={onExplain} />
              : <OptionPad apart field={tray} draft={draft} onTell={change1} onWorsening={worsening} onExplain={onExplain} short={windowHeight < layout.shortWindow && !look.large} />}
          </ScrollView>
          <View style={s.trayFoot}>
            <Pop when={asking ? 'asking' : change.text} style={s.fill}>
              <T role="smallStrong" tint={look.easy ? look.ink : color.leaf} accessibilityLiveRegion="polite">
                {asking ? (checking ? 'Pick one, and we’ll fix the plan to suit.' : 'One quick question about that next.') : change.text || (empty ? 'Every move waits for now.' : `${movesText(plan.moves.length)}, about ${plan.minutes} min`)}
              </T>
            </Pop>
            {asking && checking ? null : <QuietButton label={asking ? 'Next' : 'Done'} icon={asking ? undefined : 'check'} filled onPress={done} testID="minute-edit-done" />}
          </View>
        </Rise>
        </Sink>
      ) : null}
    </View>
  );
}

/** Says plainly how much of this is ours. */
function madeFrom(told: number, guesses: number): string {
  if (!guesses) return 'Made from your answers. Tap any to change it.';
  return `Made from ${told} ${told === 1 ? 'answer' : 'answers'} and ${guesses} ${guesses === 1 ? 'guess' : 'guesses'}, shown dashed. Tap any to change it.`;
}

const listOf = (moves: readonly Move[]) => {
  const names = moves.map((m, i) => (i ? inSentence(m) : m.name));
  return `${names.slice(0, -1).join(', ')}${names.length > 1 ? ' and ' : ''}${names[names.length - 1]}.`;
};

/** A soft change of ground: the hills begin, or the counter comes back. */
function Hill({ width, from, to }: { width: number; from: string; to: string }) {
  const h = layout.hill;
  if (from === to) return <View style={{ height: space.s12 }} />;
  return (
    <View style={{ backgroundColor: from }}>
      <Svg width={width} height={h} viewBox={`0 0 100 ${h}`} preserveAspectRatio="none">
        <Path d={`M0 ${h * 0.55} C14 ${h * 0.05} 30 ${h * 0.1} 46 ${h * 0.42} C62 ${h * 0.75} 82 ${h * 0.7} 100 ${h * 0.2} L100 ${h + 1} L0 ${h + 1} Z`} fill={to} />
      </Svg>
    </View>
  );
}

/** Says in words what an edit just did, and which rows are new. */
function useChange(plan: Plan) {
  const [state, setState] = useState<{ text: string; fresh: readonly string[] }>({ text: '', fresh: [] });
  const now = useRef(plan);
  useEffect(() => { now.current = plan; });
  return {
    ...state,
    mark: (next: Plan) => setState(describeChange(now.current, next)),
    /** A new word starts with a clean line; the rows that were new keep their tags. */
    /** Looked at, so no longer news. */
    seen: (id: string) => setState((was) => ({ ...was, fresh: was.fresh.filter((x) => x !== id) })),
    quiet: () => setState((was) => ({ ...was, text: '' })),
  };
}

/* ---------------- one movement ---------------- */

function MoveRow({ planned, kit, place, index: at, last, open, fresh, unit, setUnit, onToggle, onSets, onSwap, onExplain }: {
  planned: PlannedMove; kit: readonly Kit[]; place: Place; index: number; last: boolean; open: boolean; fresh: boolean; unit: LoadUnit; setUnit: (unit: LoadUnit) => void;
  onToggle: () => void; onSets: (sets: readonly SetPlan[]) => void; onSwap: (move: Move) => void; onExplain: (topic: Explain) => void;
}) {
  const look = useLook();
  const { move, sets } = planned;
  const tool = toolFor(move, kit);
  const right = at % 2 === 1 && !look.large;
  /** Which set is being adjusted. None until one is tapped: the numbers are there to read first. */
  const [pickSet, setPickSet] = useState<number | null>(null);
  const [swapping, setSwapping] = useState(false);
  const index = pickSet === null ? null : Math.min(pickSet, sets.length - 1);
  const set = index === null ? null : sets[index];
  const step = move.unit === 'steps' ? 5 : move.unit === 'seconds' ? 5 : 1;
  const update = (patch: Partial<SetPlan>) => onSets(sets.map((x, i) => (i === index ? { ...x, ...patch } : x)));
  return (
    <View testID={`minute-move-${move.id}`} style={[s.move, open && { backgroundColor: look.easy ? look.cream : color.white }, look.easy && [s.outlined, { borderColor: look.edge }]]}>
      {open || look.easy || look.large ? null : <Trail right={right} first={at === 0} last={last} />}
      <Tap accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${move.name}. ${doseLabel(planned, unit)}`}
        accessibilityHint={open ? 'Closes the details' : 'Shows how to do it, every set, and swaps'} onPress={onToggle} style={[s.moveHead, right && !open && s.moveRight]} testID={`minute-move-${move.id}-toggle`}>
        {open ? null : (
          <View style={s.stop}>
            <View style={[s.ground, { backgroundColor: look.easy ? look.creamDeep : look.cream }]} />
            <MoveFigure who={whoFor(move)} art={move.art} size={layout.stopArt} playing={false} still={look.still} ground={onFloor(move)} tool={tool} place={place} />
          </View>
        )}
        <View style={s.fill}>
          <View style={s.row}>
            <T role={open ? 'title' : 'option'} style={s.shrink}>{move.name}</T>
            {fresh ? <View style={s.fresh}><T role="smallStrong" tint={color.white}>New</T></View> : null}
          </View>
          {move.plain && !open && planned.feel === 'light' ? <T role="body">{move.plain}</T> : null}
          {(look.large ? doseLabel(planned, unit).split(' · ') : [doseLabel(planned, unit)]).map((line) => <T key={line} role="body" soft>{line}</T>)}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="nav" color={look.ink} />
      </Tap>
      {open ? (
        <Rise from={space.s14} style={s.detail}>
          <Unfold from={layout.stop} to={layout.openArt + space.s8} style={[s.openArt, { backgroundColor: look.easy ? look.creamDeep : color.sky[0][1] }]}>
            <MoveFigure who={whoFor(move)} art={move.art} size={layout.openArt} playing={!look.still} still={look.still} tool={tool} place={place} />
          </Unfold>
          {move.plain ? <T role="body">{`${move.plain}.`}</T> : null}
          <T role="bodyStrong">{move.setup}</T>
          {move.cues.map((cue, i) => (
            <View key={cue} style={s.cue}>
              <View style={s.cueDot}><T role="smallStrong" tint={color.white}>{String(i + 1)}</T></View>
              <T style={s.fill}>{cue}</T>
            </View>
          ))}
          <T role="body" soft>{planned.why}</T>

          <View style={s.row}>
            <T role="question" accessibilityRole="header">Your sets</T>
            {move.unit ? null : <HelpDot topic={REPS} onOpen={onExplain} />}
          </View>
          {set ? null : <T role="small" soft>Tap a set to change it.</T>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>
            {sets.map((x, i) => {
              const on = i === index;
              return (
                <Tap key={i} testID={`minute-set-${i}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setPickSet((now) => (now === i ? null : i))}
                  accessibilityLabel={`Set ${i + 1}: ${countLabel(move, x)}${move.weighted ? `, ${x.load === null ? planned.feel : loadLabel(x.load, unit)}` : ', bodyweight'}`}
                  style={[s.set, { backgroundColor: on ? look.ink : look.creamDeep }]}>
                  <T role="small" tint={on ? color.onInk : look.inkSoft}>{`Set ${i + 1}`}</T>
                  <Pop when={x.count}><T role="question" tint={on ? color.onInk : look.ink}>{String(x.count)}</T></Pop>
                  <T role="small" tint={on ? color.onInk : look.inkSoft}>{move.weighted ? (x.load === null ? (planned.feel === 'light' ? 'light' : 'you pick') : loadLabel(x.load, unit)) : move.unit ?? 'reps'}</T>
                </Tap>
              );
            })}
            {sets.length < 5 ? (
              <Tap testID="minute-set-add" accessibilityRole="button" accessibilityLabel="Add a set" onPress={() => { onSets([...sets, sets[sets.length - 1]]); setPickSet(sets.length); }}
                style={[s.set, s.setAdd, { borderColor: look.inkSoft }]}>
                <Icon name="plus" size="nav" color={look.ink} />
              </Tap>
            ) : null}
          </ScrollView>
          {set ? (
            <Rise from={space.s8} style={s.adjust}>
              <Stepper label={move.unit === 'steps' ? 'Steps' : move.unit === 'seconds' ? 'Seconds' : 'Reps'} value={String(set.count)} testID="minute-count"
                onStep={(by) => update({ count: Math.min(60, Math.max(step === 1 ? 1 : step, set.count + by * step)) })} />
              {move.weighted ? (
                <>
                  <Stepper label="Weight" value={set.load === null ? (planned.feel === 'light' ? 'Light' : 'You pick') : loadLabel(set.load, unit)} testID="minute-load" onStep={(by) => update({ load: stepLoad(set.load, by, unit, planned.feel) })} />
                  <View style={s.row}>
                    <T role="small" soft style={s.fill}>{planned.feel === 'light' ? '“Light” means the easiest one you have. You choose on the day.' : 'Pick one that makes the last two take real effort, and still feels steady.'}</T>
                    <Tap testID="minute-unit" accessibilityRole="button" accessibilityLabel={`Weights in ${unit === 'kg' ? 'kilograms' : 'pounds'}. Switch`} onPress={() => setUnit(unit === 'kg' ? 'lb' : 'kg')}
                      style={[s.unit, { backgroundColor: look.creamDeep }]}><T role="smallStrong">{unit === 'kg' ? 'Use lb' : 'Use kg'}</T></Tap>
                  </View>
                </>
              ) : null}
              {sets.length > 1 ? <QuietButton label={`Remove set ${(index ?? 0) + 1}`} onPress={() => { onSets(sets.filter((_, i) => i !== index)); setPickSet(null); }} testID="minute-set-remove" /> : null}
            </Rise>
          ) : null}
          <View style={s.actions}>
            {planned.swaps.length ? <QuietButton label="Swap this move" icon="refresh-cw" filled onPress={() => setSwapping((v) => !v)} testID="minute-swap" /> : null}
          </View>
          {swapping && planned.swaps.length ? (
            <Rise from={space.s8} style={s.swaps}>
              {planned.swaps.map((m) => (
                <Tap key={m.id} testID={`minute-swap-${m.id}`} accessibilityRole="button" accessibilityLabel={`Swap to ${m.name}. Good for ${m.gives}`} onPress={() => onSwap(m)}
                  style={[s.swapRow, { backgroundColor: look.creamDeep }]}>
                  <MoveFigure who={whoFor(m)} art={m.art} size={layout.sheetArt} playing={false} still={look.still} ground={onFloor(m)} tool={toolFor(m, kit)} place={place} />
                  <View style={s.fill}><T role="option">{m.name}</T><T role="small" soft>{`Good for ${m.gives}`}</T></View>
                </Tap>
              ))}
            </Rise>
          ) : null}
        </Rise>
      ) : null}
    </View>
  );
}

/** The path between stops. Each row draws in from its top edge and out through its bottom edge, whatever its height. */
function Trail({ right, first, last }: { right: boolean; first: boolean; last: boolean }) {
  const x = right ? 86 : 14;
  return (
    <View style={[StyleSheet.absoluteFill, s.trail]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={s.spill}>
        {first ? null : <Path d={`M50 0 C${right ? 66 : 34} 3 ${x} 8 ${x} 40`} fill="none" stroke={color.white} strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
        {last ? null : <Path d={`M${x} 60 C${x} 92 ${right ? 66 : 34} 97 50 100`} fill="none" stroke={color.white} strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
      </Svg>
    </View>
  );
}

function Stepper({ label, value, onStep, testID }: { label: string; value: string; onStep: (by: 1 | -1) => void; testID: string }) {
  return (
    <View style={s.stepper}>
      <T role="bodyStrong" style={s.fill}>{label}</T>
      <RoundButton icon="minus" label={`Less: ${label}`} soft onPress={() => onStep(-1)} testID={`${testID}-less`} />
      <View style={s.stepValue} accessibilityLiveRegion="polite"><Pop when={value}><T role="question" center>{value}</T></Pop></View>
      <RoundButton icon="plus" label={`More: ${label}`} soft onPress={() => onStep(1)} testID={`${testID}-more`} />
    </View>
  );
}

/* ---------------- safety ---------------- */

export function CareNote({ answers, onUrgent }: { answers: Answers; onUrgent: () => void }) {
  return (
    <Rise from={space.s14} style={s.care}>
      <View testID="minute-care" accessibilityLiveRegion="polite" style={s.careText}>
        <T role="question" tint={color.amberInk} accessibilityRole="header">{CARE.title}</T>
        <T tint={color.amberInk}>{CARE.body(areaPhrase((answers.ease ?? []).filter((a) => a !== 'floor')))}</T>
        <T tint={color.amberInk}>{CARE.after}</T>
      </View>
      <Tap testID="minute-urgent" accessibilityRole="button" onPress={onUrgent} style={s.careLink}><T role="option" tint={color.amberInk} style={s.underline}>When to get urgent care</T></Tap>
    </Rise>
  );
}

export function UrgentSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={URGENT.title} onClose={onClose} testID="minute-urgent-sheet">
      <T>{URGENT.lead}</T>
      {URGENT.flags.map((flag) => (
        <View key={flag} style={s.cue}><View style={s.flag} /><T style={s.fill}>{flag}</T></View>
      ))}
      <T role="small" soft>{URGENT.end}</T>
    </Sheet>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  underline: { textDecorationLine: 'underline' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: layout.gutter, minHeight: layout.topBar, zIndex: 1 },
  crop: { overflow: 'hidden' },
  hero: { zIndex: 2, flexDirection: 'row', alignItems: 'center', paddingLeft: layout.gutter, paddingBottom: space.s24 },
  heroStack: { flexDirection: 'column', alignItems: 'flex-start' },
  boiled: { alignSelf: 'flex-end', marginTop: -space.s12 },
  curve: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  block: { paddingHorizontal: layout.gutter, paddingTop: space.s12, gap: space.s6 },
  made: { paddingTop: space.s6 },
  tuck: { marginTop: -space.s20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s8, flexWrap: 'wrap', justifyContent: 'flex-start' },
  note: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.gutter },
  tray: { borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderWidth: stroke.thin, borderBottomWidth: 0, paddingTop: space.s14 },
  trayBody: { paddingHorizontal: layout.gutter, paddingBottom: space.s8 },
  trayFoot: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: layout.gutter, paddingTop: space.s8 },
  dots: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s6 },
  dot: { width: layout.bubble, height: layout.bubble, borderRadius: radius.pill },
  warm: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s8, paddingBottom: space.s6 },
  start: { width: space.s14, height: space.s14, borderRadius: radius.pill },
  stop: { width: layout.stop, height: layout.stop, alignItems: 'center', justifyContent: 'center' },
  ground: { ...StyleSheet.absoluteFill, borderRadius: radius.pill },
  moveRight: { flexDirection: 'row-reverse' },
  outlined: { borderWidth: stroke.thin, marginBottom: space.s8 },
  spill: { overflow: 'visible' },
  trail: { pointerEvents: 'none' },
  adjust: { gap: space.s12 },
  shelf: { height: space.s6, borderRadius: radius.pill, marginTop: -space.s6 },
  moves: { paddingHorizontal: space.s12 },
  move: { borderRadius: radius.sheet, padding: space.s8 },
  moveHead: { flexDirection: 'row', alignItems: 'center', gap: space.s14, minHeight: target.comfy, paddingRight: space.s8 },
  fresh: { backgroundColor: color.leaf, borderRadius: radius.pill, paddingHorizontal: space.s8 },
  detail: { gap: space.s12, paddingHorizontal: space.s8, paddingTop: space.s8, paddingBottom: space.s12 },
  openArt: { alignItems: 'center', borderRadius: radius.sheet, paddingVertical: space.s4, overflow: 'hidden' },
  cue: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' },
  cueDot: { width: space.s24, height: space.s24, borderRadius: radius.pill, backgroundColor: color.action, alignItems: 'center', justifyContent: 'center' },
  flag: { width: space.s8, height: space.s8, borderRadius: space.s4, backgroundColor: color.tomatoDeep, marginTop: space.s8 },
  sets: { gap: space.s8 },
  set: { minWidth: layout.disc, minHeight: layout.disc, borderRadius: radius.tile, paddingHorizontal: space.s12, paddingVertical: space.s8, alignItems: 'center', justifyContent: 'center' },
  setAdd: { borderWidth: stroke.thin, borderStyle: 'dashed' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  stepValue: { minWidth: layout.disc, alignItems: 'center' },
  unit: { minHeight: target.min, borderRadius: radius.pill, paddingHorizontal: space.s16, justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s4 },
  swaps: { gap: space.s8 },
  swapRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, borderRadius: radius.tile, padding: space.s8, minHeight: target.comfy },
  week: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  laterHead: { flexDirection: 'row', alignItems: 'center', minHeight: target.min },
  laterRow: { flexDirection: 'row', gap: space.s12, paddingBottom: space.s6 },
  laterDot: { width: space.s12, height: space.s12, borderRadius: radius.pill, marginTop: space.s6 },
  foot: { paddingHorizontal: layout.gutter, paddingTop: space.s6 },
  care: { backgroundColor: color.amberSoft, borderRadius: radius.tile, padding: space.s16, gap: space.s4 },
  careText: { gap: space.s6 },
  careLink: { minHeight: target.min, justifyContent: 'center', alignSelf: 'flex-start' },
});
