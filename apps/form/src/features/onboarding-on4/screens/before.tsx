// How much strength work before. The stripe climbs three terraces; the one that fits springs up under the person.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { ready, STARTS, type Start } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { Person } from '../person';
import { setsFor, type FigureMove } from '../plan';
import { BEFORE_WHOLE, beforeLayout, bundle, questionsShape } from '../shapes/questions';
import { round, size, sp, state, type, white } from '../tokens';
import { Pop, softEase, Tap, Txt, useUi, Why } from '../ui';
import { art, q } from './questions.tokens';
import { Choice, Ground, Hop, LAND, useRide } from './questionsRide';

/** Person drawing: the soles sit this far down its box, as a share of its width. */
const SOLES = 1.012;
const FIGURE: Record<Start, FigureMove> = { new: 'calf', returning: 'march', regular: 'row' };
/** The chair they hold stands to the right, so the pair is centred together. */
const ASIDE: Record<Start, number> = { new: 0.15, returning: 0.02, regular: 0 };

export function BeforeScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const heroH = heroHeight('before', ui);
  const { y, person } = beforeLayout(ui, answers.start);
  const half = bundle(answers, ui, BEFORE_WHOLE) / 2;
  const chosen = STARTS.findIndex((x) => x.id === answers.start);
  const reply = chosen < 0 ? 'Any of these is a good place to start.' : answers.start === 'regular' && setsFor(answers) < 3 ? 'Great. Two sets to begin with, then we build.' : STARTS[chosen].reply;
  const head = (
    <View style={[s.head, !ui.large && s.headIn]}>
      <Txt role="title" accessibilityRole="header" style={s.fill}>Done strength work before?</Txt>
      <Why label="Why we ask" title="Why we ask"><Txt>It sets how many sets you begin with, how light the first weights are and how much we explain. You can change it whenever you like.</Txt></Why>
    </View>
  );
  return (
    <Page heroH={heroH} scrollY={scrollY} footer={<>{ui.large ? null : <View style={[s.floor, { width: ui.width, left: (Math.min(ui.width, size.maxWidth) - ui.width) / 2 }]} />}<NextBar onNext={() => next()} note={ready('before', answers)} /></>}
      hero={(
        <View style={s.fill} accessibilityRole={ui.large ? undefined : 'radiogroup'}>
          {ui.large ? null : <Ground points={questionsShape('before', answers, ui)!.points} width={ui.width} height={heroH} depth={heroH} offset={half - 1} color={art.paper} reduce={ui.reduce} />}
          {ui.large ? null : <View pointerEvents="box-none">{head}</View>}
          {ui.large ? null : STARTS.map((x, i) => <Terrace key={x.id} i={i} on={i === chosen} top={y[i] + half} heroH={heroH} onPress={() => set({ start: x.id })} />)}
          <Climber i={Math.max(0, chosen)} y={y[Math.max(0, chosen)] - half} size={person} start={answers.start} />
        </View>
      )}>
      {ui.large ? (
        <>
          {head}
          <View style={s.stack} accessibilityRole="radiogroup">{STARTS.map((x) => <Choice key={x.id} label={x.title} detail={x.detail} name={`${x.title}. ${x.detail}`} on={x.id === answers.start} onPress={() => set({ start: x.id })} testID={`on4-start-${x.id}`} />)}</View>
        </>
      ) : null}
      {ui.large ? null : <View style={[s.floor, s.under]} />}
      <Hop on={reply} by={0.02} style={ui.large ? undefined : { minHeight: (ui.short ? type.body[1] : type.lead[1]) * 2 * Math.min(1.35, ui.scale) }}><Txt role={ui.short ? 'body' : 'lead'} accessibilityLiveRegion="polite" testID="on4-reply">{reply}</Txt></Hop>
    </Page>
  );
}

/** One third of the picture, from its terrace down: all of it is the button. */
function Terrace({ i, on, top, heroH, onPress }: { i: number; on: boolean; top: number; heroH: number; onPress: () => void }) {
  const ui = useUi();
  const x = STARTS[i];
  const y = useRide(top, ui.reduce);
  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const wide = ui.width / 3;
  const radio = ui.short ? sp.s28 : q.radio;
  return (
    <Reanimated.View style={[s.terrace, { width: wide, left: wide * i }, ride]}>
      <Pop index={i}>
        <Tap role="radio" on={on} label={`${x.title}. ${x.detail}`} onPress={onPress} testID={`on4-start-${x.id}`} style={[s.answer, { minHeight: Math.max(sp.s88, heroH - top - sp.s8) }]}>
          <View style={[s.plate, ui.short && s.plateShort, on && { backgroundColor: ui.action }]}>
            <Hop on={on} by={0.3} style={[s.radio, { width: radio, height: radio, borderColor: on ? white : ui.ink, backgroundColor: on ? white : state.clear }]}>{on ? <Icon name="check" size={radio * 0.6} color={ui.action} /> : null}</Hop>
            <Txt role="strong" align="center" tone={on ? 'white' : 'ink'}>{x.title}</Txt>
            <Txt role="meta" align="center" tone={on ? 'white' : 'soft'}>{x.detail}</Txt>
          </View>
        </Tap>
      </Pop>
    </Reanimated.View>
  );
}

/** The person waves from the foot of the stripe, then hops to the answer. They ride the stripe's own spring, so it
 * gives as they land. */
function Climber({ i, y, size: wide, start }: { i: number; y: number; size: number; start: Start | null }) {
  const ui = useUi();
  const x = ((i + 0.5) / 3) * ui.width - wide / 2 - wide * (start ? ASIDE[start] : 0);
  const at = useRide(y, ui.reduce);
  const side = useSharedValue(x);
  const air = useSharedValue(0);
  const land = useSharedValue(0);
  const still = useSharedValue(0);
  const wave = useSharedValue(0);
  const last = useRef(start);
  useEffect(() => {
    if (last.current === start) { side.value = x; return; }
    last.current = start;
    if (ui.reduce) { side.value = x; return; }
    side.value = withTiming(x, { duration: 420, easing: softEase, reduceMotion: ReduceMotion.Never });
    air.value = withSequence(ReduceMotion.Never, withTiming(1, { duration: 190, reduceMotion: ReduceMotion.Never }), withTiming(0, { duration: 230, easing: (t) => { 'worklet'; return t * t; }, reduceMotion: ReduceMotion.Never }));
    land.value = withSequence(ReduceMotion.Never, withTiming(-0.5, { duration: 190, reduceMotion: ReduceMotion.Never }), withTiming(0, { duration: 210, reduceMotion: ReduceMotion.Never }), withTiming(1, { duration: 70, reduceMotion: ReduceMotion.Never }), withSpring(0, LAND));
  }, [start, x, ui.reduce, side, air, land]);
  useEffect(() => { if (!start && !ui.reduce) wave.value = withDelay(500, withTiming(5, { duration: 2600, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never); }, [start, ui.reduce, wave]);
  const tall = wide * 1.1;
  // The top terrace is close to the title, so the hop up there stays low.
  const arc = i === STARTS.length - 1 ? 10 : 30;
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: side.value }, { translateY: at.value - wide * SOLES + 2 - air.value * arc }, { translateY: tall / 2 }, { scaleX: 1 + land.value * 0.07 }, { scaleY: 1 - land.value * 0.13 }, { translateY: -tall / 2 }],
  }));
  return <Reanimated.View pointerEvents="none" style={[s.over, motion]}><Person move={start ? FIGURE[start] : 'march'} t={start ? undefined : still} hail={start ? undefined : wave} size={wide} reduce={ui.reduce} weight={start === 'regular'} /></Reanimated.View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, over: { position: 'absolute', left: 0, top: 0 }, stack: { gap: sp.s10 },
  head: { flexDirection: 'row', alignItems: 'flex-start' }, headIn: { paddingHorizontal: size.gutter },
  floor: { position: 'absolute', top: 0, bottom: 0, backgroundColor: art.paper },
  under: { left: 0, right: 0 },
  terrace: { position: 'absolute', top: 0 },
  answer: { paddingHorizontal: sp.s4, paddingTop: sp.s8 },
  plate: { borderRadius: round.l, paddingHorizontal: sp.s8, paddingTop: sp.s10, paddingBottom: sp.s12, alignItems: 'center', gap: sp.s4 },
  plateShort: { paddingTop: sp.s6, paddingBottom: sp.s8, paddingHorizontal: sp.s4, gap: sp.s2 },
  radio: { borderRadius: round.pill, borderWidth: q.slim, alignItems: 'center', justifyContent: 'center' },
});
