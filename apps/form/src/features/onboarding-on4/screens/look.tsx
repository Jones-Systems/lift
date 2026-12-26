// Two live previews of the same plan row, side by side, with one stripe running through both. Tapping one applies it
// at once to the whole app; the chosen window springs forward and the other leans back.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { bandsAcross } from '../bandShapes';
import type { Answers, Look } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { Person } from '../person';
import { makePlan } from '../plan';
import { bandPath, nodes } from '../shapes/curve';
import { each, LOOK_PICTURE, LOOK_TITLE, LOOK_WHOLE, lookHero, lookLine, lookRows, lookTop } from '../shapes/later';
import { action, easy, edge, field, ink, round, shadow, size, sp, state, stripe, white } from '../tokens';
import { Tap, Txt, UiProvider, useUi } from '../ui';
import { late } from './later.tokens';

const LOOKS: readonly { id: Look; title: string; detail: string }[] = [
  { id: 'standard', title: 'Lively', detail: 'Sunny colors, regular words' },
  { id: 'easy', title: 'Easier to see', detail: 'Bigger words, stronger edges' },
];
export function LookScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const heroH = lookHero(ui), top = lookTop(ui), line = nodes(lookLine(ui));
  const gap = sp.s12, inside = Math.min(ui.width, size.maxWidth) - size.gutter * 2;
  const rows = lookRows(ui), stacked = ui.large || rows;
  const w = stacked ? inside : (inside - gap) / 2, h = stacked ? (heroH - top - gap) / 2 : heroH - top;
  const left = (ui.width - inside) / 2;
  return (
    <Page heroH={heroHeight('look', ui)} scrollY={scrollY} footer={<NextBar label="See my plan" onNext={() => next()} />}
      hero={<View style={s.fill}>
        <View style={s.words}><Txt role="title" accessibilityRole="header">{LOOK_TITLE}</Txt></View>
        <View accessibilityRole="radiogroup" style={[s.pair, { top, left, width: inside, gap, flexDirection: stacked ? 'column' : 'row' }]}>
          {LOOKS.map((x, i) => (
            <Lean key={x.id} on={answers.look === x.id} side={i ? 1 : -1}>
              <Tap role="radio" on={answers.look === x.id} label={`${x.title}. ${x.detail}`} onPress={() => set({ look: x.id })} testID={`on4-look-${x.id}`} style={{ width: w, height: h }}>
                <UiProvider easier={x.id === 'easy'} width={ui.width} height={ui.height}>
                  <Window id={x.id} title={x.title} detail={x.detail} on={answers.look === x.id} answers={answers} width={w} height={h} dx={left + (stacked ? 0 : i * (w + gap))} dy={top + (rows ? i * (h + gap) : 0)} heroH={heroH} line={line} rows={rows} />
                </UiProvider>
              </Tap>
            </Lean>
          ))}
        </View>
      </View>}>
      <Txt align="center">Change it any time with Aa+.</Txt>
    </Page>
  );
}
function Lean({ on, side, children }: { on: boolean; side: number; children: ReactNode }) {
  const { reduce } = useUi();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => { v.value = reduce ? (on ? 1 : 0) : withSpring(on ? 1 : 0, { stiffness: 230, damping: 24, mass: 1, reduceMotion: ReduceMotion.Never }); }, [on, reduce, v]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: 0.95 + v.value * 0.05 }, { rotate: `${(1 - v.value) * side * 1.6}deg` }] }));
  return <Reanimated.View style={motion}>{children}</Reanimated.View>;
}
/** The real thing in small: this window's own text size, edges and background, from the same parts as the app. */
function Window({ id, title, detail, on, answers, width, height, dx, dy, heroH, line, rows }: { id: Look; title: string; detail: string; on: boolean; answers: Answers; width: number; height: number; dx: number; dy: number; heroH: number; line: readonly number[]; rows: boolean }) {
  const ui = useUi();
  const calm = id === 'easy';
  const plan = makePlan(answers), move = plan.moves[0];
  const thick = each(answers, LOOK_WHOLE) * (ui.short ? 0.72 : 1);
  const picture = rows ? Math.min(LOOK_PICTURE * 0.94, height * 0.8) : Math.min(width * 0.86, height * (ui.short ? 0.3 : 0.4));
  const tone = on ? 'white' : 'ink', face = on ? (calm ? easy.action : action) : white;
  const sample = `${plan.minutes} minutes, ${plan.moves.length} movements`;
  return (
    <View style={[s.window, { width, height, backgroundColor: calm ? easy.field : field.butter, borderColor: calm ? easy.ink : on ? ink : state.clear, borderWidth: calm ? easy.edge : edge.thin }]}>
      <Svg width={ui.width} height={heroH} style={{ position: 'absolute', left: -dx - easy.edge, top: -dy - easy.edge }}>
        {bandsAcross(answers, thick).map((b) => <Path key={b.color} d={bandPath(line, ui.width, heroH, b.at, 1)} stroke={stripe[b.color]} strokeWidth={b.wide * 1.02} fill="none" />)}
      </Svg>
      {rows ? <View style={s.row}>
        <View style={[s.beside, { width: LOOK_PICTURE }]}><Person move={move.figure} size={picture} reduce playing={false} weight={move.held === 'dumbbell'} /></View>
        <View style={[s.words2, { backgroundColor: face, borderLeftColor: calm ? easy.ink : state.clear, borderLeftWidth: calm ? easy.edge : 0 }]}>
          <View style={s.clear}><Txt role="strong" tone={tone}>{title}</Txt></View>
          <Txt tone={tone}>{sample}</Txt>
        </View>
      </View> : <>
      <View style={[s.stage, { minHeight: picture }]}><Person move={move.figure} size={picture} reduce playing={false} weight={move.held === 'dumbbell'} /></View>
      <View style={s.example} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Txt role={ui.short ? 'strong' : 'heading'}>Today</Txt>
        <Txt>{sample}</Txt>
      </View>
      <View style={[s.name, height > late.roomy && !ui.large && { minHeight: height * late.nameShare }, { backgroundColor: face, borderTopColor: calm ? easy.ink : state.clear, borderTopWidth: calm ? easy.edge : 0 }]}>
        <Txt role="strong" tone={on ? 'white' : 'ink'}>{title}</Txt>
        {height > late.roomy && !ui.large ? <Txt role="meta" tone={on ? 'white' : 'soft'}>{detail}</Txt> : null}
      </View></>}
      <View style={[s.check, { borderColor: on ? white : calm ? easy.ink : ink, backgroundColor: on ? (calm ? easy.action : action) : white }]}>{on ? <Icon name="check" size={20} color={white} /> : null}</View>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, row: { flex: 1, flexDirection: 'row' }, beside: { alignItems: 'center', justifyContent: 'center' }, words2: { flex: 1, justifyContent: 'center', padding: sp.s12, gap: sp.s4 }, clear: { paddingRight: late.check }, words: { paddingHorizontal: size.gutter }, pair: { position: 'absolute' },
  window: { borderRadius: round.l, overflow: 'hidden', boxShadow: shadow.lift }, stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  example: { paddingHorizontal: sp.s12, paddingVertical: sp.s8 }, name: { justifyContent: 'center', paddingHorizontal: sp.s12, paddingVertical: sp.s12, minHeight: size.option },
  check: { position: 'absolute', right: sp.s10, top: sp.s10, width: late.check, height: late.check, borderRadius: late.check / 2, borderWidth: edge.thin, alignItems: 'center', justifyContent: 'center' },
});
