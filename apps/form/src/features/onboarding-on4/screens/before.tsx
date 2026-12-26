// How much strength work before. The stripe climbs three easy terraces; the one that fits rises to meet the person,
// who walks up to it and shows a movement of that kind.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { ready, STARTS, type Start } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { Person } from '../person';
import { setsFor, type FigureMove } from '../plan';
import { BOX, WALK } from '../poses';
import { BEFORE_WHOLE, beforeLayout, bundle, groundAt, questionsShape, stacks } from '../shapes/questions';
import { edge, round, size, sp, state, type, white } from '../tokens';
import { softEase, Tap, Txt, useUi, Why } from '../ui';
import { art, q } from './questions.tokens';
import { Choice, Ground, Hop, useLand, useRide } from './questionsRide';

/** What they do once they get there: knees up, a hip hinge, a row with two light weights. */
const FIGURE: Record<Start, FigureMove> = { new: 'march', returning: 'hinge', regular: 'row' };

export function BeforeScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const heroH = heroHeight('before', ui);
  const { y, person } = beforeLayout(ui, answers.start);
  const half = bundle(answers, ui, BEFORE_WHOLE) / 2;
  const chosen = STARTS.findIndex((x) => x.id === answers.start);
  const land = useLand(questionsShape('before', answers, ui)!.points, ui.reduce, stacks(ui) ? 0 : 0.5);
  // The ground below the picture comes up as one piece with the hill.
  const floor = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, groundAt(land.value, 0) * heroH + half - heroH) }] }));
  const reply = chosen < 0 ? 'Any of these is a good place to start.' : answers.start === 'regular' && setsFor(answers) < 3 ? 'Two sets to begin with, then we build.' : STARTS[chosen].reply;
  const head = (
    <View style={[s.head, !stacks(ui) && s.headIn]}>
      <Txt role="title" accessibilityRole="header" style={s.fill}>Done strength work before?</Txt>
      <Why label="Why we ask" title="Why we ask"><Txt>It sets how many sets you begin with, how light the first weights are and how much we explain. You can change it whenever you like.</Txt></Why>
    </View>
  );
  return (
    <Page heroH={heroH} scrollY={scrollY} footer={<>{stacks(ui) ? null : <Reanimated.View style={[s.floor, { width: ui.width, left: (Math.min(ui.width, size.maxWidth) - ui.width) / 2 }, floor]} />}<NextBar onNext={() => next()} note={ready('before', answers)} /></>}
      hero={(
        <View style={s.fill} accessibilityRole={stacks(ui) ? undefined : 'radiogroup'}>
          {stacks(ui) ? null : <Ground land={land} width={ui.width} height={heroH} depth={heroH} offset={half - 1} color={art.paper} />}
          {stacks(ui) ? null : <View pointerEvents="box-none">{head}</View>}
          <Walker i={Math.max(0, chosen)} land={land} heroH={heroH} half={half} size={person} start={answers.start} />
          {stacks(ui) ? null : STARTS.map((x, i) => <Terrace key={x.id} i={i} on={i === chosen} top={y[i] + half} heroH={heroH} onPress={() => set({ start: x.id })} />)}
        </View>
      )}>
      {stacks(ui) ? (
        <>
          {head}
          <View style={s.stack} accessibilityRole="radiogroup">{STARTS.map((x) => <Choice key={x.id} label={x.title} detail={x.detail} name={`${x.title}. ${x.detail}`} on={x.id === answers.start} onPress={() => set({ start: x.id })} testID={`on4-start-${x.id}`} />)}</View>
        </>
      ) : null}
      {stacks(ui) ? null : <Reanimated.View style={[s.floor, s.under, floor]} />}
      <View style={stacks(ui) ? undefined : { minHeight: (ui.short ? type.body[1] : type.lead[1]) * 2 * Math.min(1.35, ui.scale) }}><Txt role={ui.short ? 'body' : 'lead'} accessibilityLiveRegion="polite" testID="on4-reply">{reply}</Txt></View>
    </Page>
  );
}

/** One third of the picture, from its terrace down: all of it is the button. */
function Terrace({ i, on, top, heroH, onPress }: { i: number; on: boolean; top: number; heroH: number; onPress: () => void }) {
  const ui = useUi();
  const x = STARTS[i];
  const y = useRide(top, ui.reduce, top + heroH * 0.5);
  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const wide = ui.width / 3;
  return (
    <Reanimated.View style={[s.terrace, { width: wide, left: wide * i }, ride]}>
      <Tap role="radio" on={on} label={`${x.title}. ${x.detail}`} onPress={onPress} testID={`on4-start-${x.id}`} style={[s.answer, !ui.short && s.lower, { minHeight: Math.max(sp.s88, heroH - top - sp.s8) }]}>
        <View style={[s.plate, ui.short && s.plateShort, { borderColor: on ? ui.ink : state.clear, backgroundColor: on ? white : state.clear }]}>
          <Hop on={on} by={0.08} style={[s.radio, { borderColor: on ? ui.action : ui.ink, backgroundColor: on ? ui.action : state.clear }]}>{on ? <Icon name="check" size={q.radio * 0.68} color={white} /> : null}</Hop>
          <Txt role="strong" align="center">{x.title}</Txt>
          <Txt role="meta" align="center" tone="soft">{x.detail}</Txt>
        </View>
      </Tap>
    </Reanimated.View>
  );
}

const HIP = 160;
/** Walks along the stripe with one foot always planted on it, then shows the movement twice and stands easy. */
function Walker({ i, land, heroH, half, size: wide, start }: { i: number; land: SharedValue<number[]>; heroH: number; half: number; size: number; start: Start | null }) {
  const ui = useUi();
  const place = ((i + 0.5) / 3) * ui.width;
  const loop = (WALK.loop * wide) / BOX.w;
  const enters = !start && !ui.reduce;
  // Where this walk began and ends, how far through its two-step loop it started, and how many loops it takes.
  const from = useSharedValue(enters ? -loop / 2 : place), to = useSharedValue(place);
  const begun = useSharedValue(0), loops = useSharedValue(1), along = useSharedValue(enters ? 0 : 1), rep = useSharedValue(0), face = useSharedValue(1);
  const [move, setMove] = useState<FigureMove | 'walk'>(enters ? 'walk' : 'march');
  const seen = useRef<{ start: Start | null; place: number } | null>(null);

  useEffect(() => {
    const was = seen.current;
    seen.current = { start, place };
    if (ui.reduce || (was && was.start === start) || (!was && start)) { from.value = place; to.value = place; along.value = 1; if (ui.reduce && start) setMove(FIGURE[start]); return undefined; }
    const now = from.value + (to.value - from.value) * along.value;
    const turned = (begun.value + loops.value * along.value) % 1;
    const far = Math.abs(place - now);
    const count = far < 2 ? 0 : Math.max(1, Math.round(far / loop + turned)) - turned;
    const wait = rep.value > 0.03 ? 140 : 0;
    const time = count ? 280 + count * 680 : 0;
    rep.value = withTiming(0, { duration: 140, reduceMotion: ReduceMotion.Never });
    if (count) {
      from.value = now; to.value = place; begun.value = turned; loops.value = count;
      along.value = 0;
      along.value = withDelay(wait, withTiming(1, { duration: time, easing: Easing.bezier(0.36, 0.18, 0.5, 1), reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
      face.value = withTiming(place < now ? -1 : 1, { duration: 130, reduceMotion: ReduceMotion.Never });
    }
    if (count) setMove('walk');
    const stands = start ? undefined : setTimeout(() => setMove('march'), wait + time + 20);
    if (!start) return () => clearTimeout(stands);
    const half1 = 1150, reps = 2;
    const shows = setTimeout(() => {
      face.value = withTiming(1, { duration: 130, reduceMotion: ReduceMotion.Never });
      setMove(FIGURE[start]);
      const go = (v: number) => withTiming(v, { duration: half1, easing: softEase, reduceMotion: ReduceMotion.Never });
      rep.value = withDelay(620, withRepeat(withSequence(go(1), go(0)), reps, false, undefined, ReduceMotion.Never), ReduceMotion.Never);
    }, wait + time + 40);
    const rests = setTimeout(() => setMove('march'), wait + time + 900 + half1 * 2 * reps);
    return () => { clearTimeout(shows); clearTimeout(rests); };
  }, [start, place, loop, ui.reduce, from, to, begun, loops, along, rep, face]);

  // While walking the pose comes from how far they have come, so no foot ever slides.
  const pose = useDerivedValue(() => (along.value > 0 && along.value < 1 ? (begun.value + loops.value * along.value) % 1 : rep.value));
  const motion = useAnimatedStyle(() => {
    const at = begun.value + loops.value * along.value;
    const spot = (loop2: number) => from.value + ((to.value - from.value) * (loop2 - begun.value)) / (loops.value || 1);
    // The body rises onto each foot as it takes the weight.
    const foot = Math.floor(at * 2 + 0.0001) / 2, k = Math.max(0, Math.min(1, ((at - foot) * 2 - 0.24) / 0.52));
    const ground = (x: number) => groundAt(land.value, x / ui.width) * heroH - half;
    const a = ground(spot(foot)), b = ground(spot(foot + 0.5));
    return {
      transform: [
        { translateX: from.value + (to.value - from.value) * along.value - wide / 2 }, { translateY: a + (b - a) * k * k * (3 - 2 * k) - (wide * (BOX.ground - 1)) / BOX.w },
        { scaleX: face.value }, { translateX: (wide * (BOX.w / 2 - HIP)) / BOX.w },
      ],
    };
  });
  return <Reanimated.View pointerEvents="none" style={[s.over, motion]}><Person move={move} t={pose} size={wide} reduce={ui.reduce} weight={start === 'regular'} bands={5} shade={false} /></Reanimated.View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, over: { position: 'absolute', left: 0, top: 0 }, stack: { gap: sp.s10 },
  head: { flexDirection: 'row', alignItems: 'flex-start' }, headIn: { paddingHorizontal: size.gutter },
  floor: { position: 'absolute', top: 0, bottom: 0, backgroundColor: art.paper },
  under: { left: 0, right: 0 },
  terrace: { position: 'absolute', top: 0 },
  answer: { paddingHorizontal: sp.s4, paddingTop: sp.s8 }, lower: { paddingTop: sp.s16 },
  plate: { borderRadius: round.m, borderWidth: edge.thin, paddingHorizontal: sp.s8, paddingTop: sp.s10, paddingBottom: sp.s12, alignItems: 'center', gap: sp.s4 },
  plateShort: { paddingTop: sp.s6, paddingBottom: sp.s8, paddingHorizontal: sp.s4, gap: sp.s2 },
  radio: { width: q.radio, height: q.radio, borderRadius: q.radio / 2, borderWidth: edge.thin, alignItems: 'center', justifyContent: 'center' },
});
