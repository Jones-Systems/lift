// One movement, close up. The figure and its two finishes come first, then the one cue to hold on to, then what is working.
// Friendly and clinical keep the same places. Clinical, and advanced detail in either, adds when in the rep each muscle works.
import React, { useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';
import { Icon } from '../../shared/Icon';
import { DAY, dayName, MOVES, monthDay, TODAY, type SetPlan } from '../data';
import { CREDIT, Figure } from '../figure/Figure';
import { finish } from '../figure/finish';
import { placeOf, tellingMoment, trackOf, wall, type Reel } from '../figure/engine';
import { momentOf, TIMINGS } from '../muscle/timing';
import { Arrive, useCalm } from '../motion';
import { useForm } from '../store';
import { cast, useLight, type Skin } from '../theme';
import { fade, fixed, round, size, space } from '../tokens';
import { Plate, Press, quiet, Round, Screen, T, useSay } from '../ui';
import { Sources } from './movement/Sources';
import { Timing, usePlace } from './movement/Timing';
import { bead, stage } from './movement/tokens';
import { PARTS, PLACE } from './movement/words';

/** Everyday or Muscles: the same person, and the rep goes on. */
function Finish() {
  const { act, skin } = useForm(), l = useLight();
  const side = (to: Skin, word: string) => { const on = skin === to; return <Press key={to} role="radio" selected={on} label={to === 'person' ? 'Show the person in everyday clothes' : 'Show the muscles that work'} testID={`skin-${to}`} onPress={() => act({ do: 'skin', skin: to })}
    style={{ flex: 1, paddingHorizontal: space.tight, alignItems: 'center', justifyContent: 'center', borderRadius: round.touch, backgroundColor: on ? l.action : 'transparent' }}><T kind="label" color={on ? l.onAction : l.ink} numberOfLines={1}>{word}</T></Press>; };
  return <View accessibilityRole="radiogroup" accessibilityLabel="How the figure is shown" style={[{ flex: 1, flexDirection: 'row', borderRadius: round.control, padding: space.tight, backgroundColor: l.plate }, cast(fixed.liftShadow)]}>{side('person', 'Everyday')}{side('muscle', 'Muscles')}</View>;
}
/** The name of the movement, and while the figure stands still, the moment it shows with a step to either side. */
function Heading({ move, reel, step, paused, go }: { move: string; reel: { current: Reel }; step: number; paused: boolean; go: (t: number) => void }) {
  const t = usePlace(move, reel, step), track = trackOf(move), e = track.exercise, m = MOVES[move];
  const stops = useMemo(() => TIMINGS[move].moments.map(([name, half, height]) => ({ name, t: momentOf(e, half, height) })).concat({ name: e.tempo.first === 'lower' ? 'Lowest point' : 'Top', t: (e.tempo.start + e.tempo.out + e.tempo.end / 2) / track.seconds }, { name: 'Start', t: 0 }).sort((a, b) => a.t - b.t), [move, e, track]);
  const near = stops.reduce((best, x, i) => { const gap = (y: number) => Math.min(Math.abs(y - t), 1 - Math.abs(y - t)); return gap(x.t) < gap(stops[best].t) ? i : best; }, 0), hop = (by: number) => go(stops[(near + by + stops.length) % stops.length].t);
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.small, minHeight: size.touch }}>
    <View style={{ flex: 1 }}><T kind="head" accessibilityRole="header">{m.name}</T><T kind="note" soft accessibilityLiveRegion={paused ? 'polite' : 'none'}>{paused ? `${stops[near].name}, ${near + 1} of ${stops.length}` : KIND[m.kind]}</T></View>
    {paused && <><Round icon="back" label="Previous moment" onPress={() => hop(-1)} tone="plate" /><Round icon="next" label="Next moment" onPress={() => hop(1)} tone="plate" /></>}
  </View>;
}
const KIND = { barbell: 'With a barbell', dumbbells: 'With dumbbells', bodyweight: 'Bodyweight' } as const;
const UP: CSSAnimationKeyframes = { from: { opacity: fade.arriving, transform: [{ translateY: 44 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } };
const DOWN: CSSAnimationKeyframes = { from: { opacity: fade.arriving, transform: [{ translateY: -30 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } };
/** One cue leads. Tapping another moves it to the front, and it stays there in the workout too. */
function Cues({ move }: { move: string }) {
  const { s, act } = useForm(), l = useLight(), say = useSay(), calm = useCalm(), touched = useRef(false), m = MOVES[move], list = say(m.kindCues, m.cues), first = s.cues[move] ?? 0;
  const slide = (up: boolean) => touched.current && !calm ? { animationName: up ? UP : DOWN, animationDuration: say(420, 200), animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)' as never } : undefined;
  return <View style={{ gap: space.small }}>
    <Animated.View key={`lead-${first}`} style={slide(true)}><Plate pad={space.page} style={{ gap: space.hair }}><T kind="note" soft>{say('Keep this one in mind', 'First cue')}</T><T kind="title" accessibilityLiveRegion="polite">{list[first]}</T></Plate></Animated.View>
    {list.map((cue, n) => n === first ? null : <Animated.View key={`${n}-${first}`} style={slide(false)}><Press testID={`cue-${n}`} label={`${cue}. Put this first`} onPress={() => { touched.current = true; act({ do: 'cue', move, first: n }); }}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: space.medium, paddingHorizontal: space.page, paddingVertical: space.small, borderRadius: l.round.inner }, quiet(l)]}><T style={{ flex: 1 }}>{cue}</T><Icon name="up" color={l.action} size={size.icon} /></Press></Animated.View>)}
  </View>;
}
function Working({ move, only, light }: { move: string; only: string[] | null; light: (groups: string[] | null) => void }) {
  const l = useLight(), m = MOVES[move], paint = finish(l, 'muscle').lit;
  const chips = (names: string[], color: string) => names.map(name => { const parts = PARTS[name] ?? [], on = !!only && only.join() === parts.join(); return <Press key={name} selected={on} label={`${name}: ${PLACE[parts[0]]}${on ? '. Show every muscle' : '. Show only this one'}`} onPress={() => light(on ? null : parts)}
    style={{ flexDirection: 'row', alignItems: 'center', gap: space.small, paddingHorizontal: space.large, borderRadius: round.touch, backgroundColor: on ? l.actionSoft : l.plate }}><View style={{ width: bead.dot, height: bead.dot, borderRadius: bead.dot, backgroundColor: color }} /><T kind="label" color={on ? l.onActionSoft : l.ink}>{name}</T></Press>; });
  const row = (word: string, names: string[], color: string) => names.length > 0 && <View style={{ gap: space.snug }}><T kind="note" soft>{word}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.small }}>{chips(names, color)}</View></View>;
  const told = only && [...m.muscles, ...m.helpers].find(n => PARTS[n]?.join() === only.join());
  return <View style={{ gap: space.medium }}>{row('Doing most of the work', m.muscles, paint.main[1])}{row('Helping', m.helpers, paint.help[1])}{told && <T soft accessibilityLiveRegion="polite">{told}: {PLACE[only[0]]}.</T>}<Sources move={move} each /></View>;
}
/** What scrolls away under the figure dissolves into the page. */
const UNDER = Platform.OS === 'web' && { maskImage: 'linear-gradient(to bottom, transparent, black 14px)' } as never;
const sum = (sets: SetPlan[]) => { const lb = sets.map(x => x.lb), reps = sets.map(x => x.reps), range = (a: number[]) => Math.min(...a) === Math.max(...a) ? `${a[0]}` : `${Math.min(...a)} to ${Math.max(...a)}`; return `${sets.length} sets of ${range(reps)}, ${lb.some(x => x === null) ? 'bodyweight' : `${range(lb as number[])} lb`}`; };

export function Movement() {
  const { s, act, skin, advanced, workout, coming } = useForm(), l = useLight(), say = useSay(), calm = useCalm(), window = useWindowDimensions(), m = MOVES[s.move] ?? MOVES['back-squat'], move = m.id, track = trackOf(move);
  const width = Math.min(402, window.width) - 2 * space.page, height = Math.round(Math.min(stage.most, Math.max(stage.least, window.height * stage.share)));
  const reel = useRef<Reel>({ playing: !calm, t: calm ? tellingMoment(track) : 0, since: wall() }), [step, setStep] = useState(0), [only, setOnly] = useState<string[] | null>(null);
  const put = (playing: boolean, t = placeOf(track.seconds, reel.current)) => { reel.current = { playing, t, since: wall() }; setStep(n => n + 1); }, playing = reel.current.playing;
  /** One muscle by itself only shows on the bare figure. */
  const lightOnly = (groups: string[] | null) => { setOnly(groups); if (groups && skin !== 'muscle') act({ do: 'skin', skin: 'muscle' }); };
  const timed = l.id === 'clinical' || advanced, plan = coming.map(c => ({ at: c.at, w: workout(c.workout) })).flatMap(({ at, w }) => w.items.filter(i => i.move === move).map(i => ({ at, name: w.name, sets: i.sets }))).slice(0, 2);
  const when = (at: number) => at === TODAY ? 'Today' : at - TODAY < 7 * DAY ? dayName(at) : monthDay(at);
  // The figure stands in the light of the page itself, from one side of the screen to the other.
  const panel = <View>
    <Heading move={move} reel={reel} step={step} paused={!playing} go={t => put(false, t)} />
    <View style={{ marginHorizontal: -space.page }}><Figure move={move} width={width + 2 * space.page} height={height} air="none" turn reel={reel} only={skin === 'muscle' ? only : null} /></View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.small, paddingTop: space.small }}><Finish /><Round icon={playing ? 'pause' : 'play'} label={playing ? 'Pause the movement' : 'Play the movement'} onPress={() => put(!playing)} tone="plate" size={size.control} /></View>
  </View>;
  const rest = <>
    <Cues move={move} />
    {timed ? <Arrive order={1}><Plate pad={space.page} style={{ gap: space.small }}><T kind="head">{say('When each muscle works', 'Muscle timing')}</T><Timing move={move} width={width - 2 * space.page} reel={reel} step={step} scrub={t => put(false, t)} only={only} light={lightOnly} /></Plate></Arrive>
      : <Arrive order={1}><Working move={move} only={only} light={lightOnly} /></Arrive>}
    {plan.length > 0 && <Arrive order={2}><View style={{ gap: space.tight }}><T kind="label">{say('Coming up in your plan', 'In your plan')}</T>{plan.map(x => <T key={x.at} soft>{when(x.at)}: {sum(x.sets)}</T>)}</View></Arrive>}
    <T kind="small" soft>{CREDIT}</T>
  </>;
  // The figure stays in sight while the rest scrolls, so a cue or a strip can be tried on it at once. A short window scrolls as one.
  const pinned = window.height >= (s.large ? stage.pinLarge : stage.pin);
  return <Screen title={window.width < (s.large ? stage.wideLarge : stage.wide) ? ' ' : 'Movement'} back={() => act({ do: 'back' })} tabs={false} scroll={!pinned}>
    {pinned ? <>{panel}<ScrollView style={[{ flex: 1, marginHorizontal: -space.page }, UNDER]} contentContainerStyle={{ paddingHorizontal: space.page, paddingTop: space.large, paddingBottom: space.huge, gap: space.large }} showsVerticalScrollIndicator={false}>{rest}</ScrollView></> : <>{panel}{rest}</>}
  </Screen>;
}
