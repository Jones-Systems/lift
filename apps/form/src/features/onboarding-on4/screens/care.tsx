// Anything to be gentle with? A friendly figure to tap, with a label beside each spot. The person's own stripe
// comes to the chosen place, wraps it softly, and the line under the question says what changes.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { pickedColors } from '../bandShapes';
import { UrgentHelp } from '../help';
import { AREAS, careWords, ready, toggle, type Answers, type Area } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { Person } from '../person';
import { careReply } from '../plan';
import { careLayout, CARE_TITLE, CHECK_TITLE, FRONT, PAUSE_TITLE, pauseFloor, pauseHero, SPOTS } from '../shapes/later';
import { easy, round, shadow, size, sp, white } from '../tokens';
import { Button, Pill, Pop, Tap, Txt, useSheet, useUi, Why, type Ui } from '../ui';
import { late, paint } from './later.tokens';
import { AreaBead, FrontFigure } from './laterFigure';

export function CareScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const layout = careLayout(ui);
  const k = layout.k;
  const pick = (area: Area) => set({ care: toggle(answers.care, area), careSkipped: false, worsening: null });
  const chosen = answers.care.length;
  const labels = placeLabels(ui);
  return (
    <Page heroH={heroHeight('care', ui)} scrollY={scrollY}
      footer={<NextBar label={chosen ? 'Next' : 'All good, nothing to add'} onNext={() => next({ careSkipped: false, worsening: chosen ? answers.worsening : null })} skip="I’d rather not say" onSkip={() => next({ care: [], careSkipped: true, worsening: null })} />}
      hero={<View style={s.fill}>
        <View style={s.words}>
          <View style={s.head}><Txt role="title" accessibilityRole="header" style={s.fill}>{CARE_TITLE}</Txt>
            <Why label="Why we ask about sore spots" title="Why we ask"><Txt>We swap movements that load a sore spot for kinder ones. This isn’t a diagnosis. It’s your choice to share it.</Txt></Why></View>
          <Txt accessibilityLiveRegion="polite" testID="on4-care-reply">{chosen ? careReply(answers, ui.short) : ui.short ? 'So we can plan around it.' : 'Tap a spot and we’ll plan around it. It only changes your plan.'}</Txt>
        </View>
        <View style={{ position: 'absolute', left: layout.left, top: layout.top }}>
          <FrontFigure size={FRONT.h * k} care={answers.care} colors={pickedColors(answers)} reduce={ui.reduce} label={chosen ? `A person with a soft wrap on the ${careWords(answers.care)}` : 'A person standing, seen from the front'} />
        </View>
        {/* The figure itself is tappable; the labels beside it are the same choice for everyone. */}
        {AREAS.flatMap((x) => SPOTS[x.id].xs.map((sx, i) => {
          const w = Math.max(late.target, (x.id === 'back' ? 80 : x.id === 'balance' ? 130 : x.id === 'shoulders' ? 62 : 46) * k), h = Math.max(late.target, 44 * k);
          return <Pressable key={`${x.id}${i}`} testID={`on4-spot-${x.id}-${i}`} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" focusable={false} onPress={() => pick(x.id)}
            style={{ position: 'absolute', left: layout.left + sx * k - w / 2, top: layout.top + SPOTS[x.id].y * k - h / 2, width: w, height: h }} />;
        }))}
        {ui.large ? null : <>
          <Svg width={ui.width} height={layout.hero} style={s.lines} pointerEvents="none">{AREAS.map((x) => {
            const spot = SPOTS[x.id], left = spot.side === 'left';
            const x1 = left ? sp.s8 + labels.width : ui.width - sp.s8 - labels.width, x2 = layout.left + spotEdge(x.id) * k, y2 = layout.top + spot.y * k, y1 = labels.y[x.id];
            return answers.care.includes(x.id) ? null : <Path key={x.id} d={`M${x1} ${y1} C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`} stroke={ui.ink} strokeWidth={ui.easier ? easy.edge : 1.5} strokeDasharray="1 5" strokeLinecap="round" fill="none" />;
          })}{AREAS.filter((x) => !answers.care.includes(x.id)).map((x) => <Circle key={x.id} cx={layout.left + spotEdge(x.id) * k} cy={layout.top + SPOTS[x.id].y * k} r={5} fill={paint.cushion} stroke={ui.ink} strokeWidth={1.5} />)}</Svg>
          {AREAS.map((x) => <View key={x.id} style={[{ position: 'absolute', top: labels.y[x.id] - late.target / 2, width: labels.width }, SPOTS[x.id].side === 'left' ? s.left : s.right]}><AreaChip area={x.id} title={x.title} on={answers.care.includes(x.id)} onPress={() => pick(x.id)} /></View>)}
        </>}
      </View>}>
      {ui.large ? <View style={s.row}>{AREAS.map((x) => <Pill key={x.id} label={x.title} on={answers.care.includes(x.id)} onPress={() => pick(x.id)} testID={`on4-area-${x.id}`} />)}</View> : null}
    </Page>
  );
}
/** Where a label's dotted line meets the body. */
function spotEdge(area: Area): number { return { shoulders: 74, wrists: 47, knees: 92, back: 150, hips: 156, balance: 178 }[area]; }
/** Labels sit level with their spot, pushed apart where two are close. */
function placeLabels(ui: Ui): { y: Record<Area, number>; width: number } {
  const l = careLayout(ui);
  const width = Math.min(late.sideChip * Math.max(1, ui.scale * 0.98), (ui.width - 132 * l.k - size.gutter) / 2);
  const y = {} as Record<Area, number>;
  const lowest = l.hero - late.target / 2;
  for (const side of ['left', 'right'] as const) {
    const group = AREAS.filter((x) => SPOTS[x.id].side === side).sort((p, q) => SPOTS[p.id].label - SPOTS[q.id].label);
    const gap = late.target + late.chipGap;
    let floor = l.words + late.target / 2;
    group.forEach((x, i) => { const want = l.top + SPOTS[x.id].label * l.k; y[x.id] = Math.min(lowest - (group.length - 1 - i) * gap, Math.max(floor, want)); floor = y[x.id] + gap; });
  }
  return { y, width };
}
function AreaChip({ area, title, on, onPress }: { area: Area; title: string; on: boolean; onPress: () => void }) {
  const ui = useUi();
  return (
    <Tap role="checkbox" on={on} label={title} onPress={onPress} testID={`on4-area-${area}`}
      style={[s.chip, { backgroundColor: on ? ui.action : white, borderColor: ui.ink, borderWidth: ui.easier ? easy.edge : 0 }]}>
      <Txt role="strong" tone={on ? 'white' : 'ink'} align="center">{title}</Txt>
    </Tap>
  );
}
/* ---------------- the quick check ---------------- */

const CHECKS = [{ id: 'no', title: 'No, it’s been like this a while' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' }] as const;
export function CareCheckScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const heroH = heroHeight('care-check', ui);
  const [first, ...rest] = CHECKS;
  const option = (x: (typeof CHECKS)[number], grow = false) => {
    const on = answers.worsening === x.id;
    return <View key={x.id} style={grow ? s.fill : undefined}><Tap role="radio" on={on} label={x.title} onPress={() => set({ worsening: x.id })} testID={`on4-check-${x.id}`}
      style={[s.option, { backgroundColor: on ? ui.action : white, borderColor: ui.ink, borderWidth: ui.easier ? easy.edge : 0 }]}><Txt role="button" tone={on ? 'white' : 'ink'} align="center">{x.title}</Txt></Tap></View>;
  };
  return (
    <Page heroH={heroH} scrollY={scrollY} footer={<NextBar onNext={() => next()} note={ready('care-check', answers)} />} hero={<Beads answers={answers} height={heroH} />}>
      <Txt role="title" accessibilityRole="header">{CHECK_TITLE}</Txt>
      <Txt role="lead">{`About your ${careWords(answers.care)}. If it is, we’ll suggest getting it checked first.`}</Txt>
      <View style={s.options} accessibilityRole="radiogroup">
        {option(first)}
        <View style={ui.large ? s.options : s.pair}>{rest.map((x) => option(x, !ui.large))}</View>
      </View>
    </Page>
  );
}
/** The chosen places as round windows threaded on the stripe. They sink a little when they need a rest. */
function Beads({ answers, height }: { answers: Answers; height: number }) {
  const ui = useUi();
  const areas = AREAS.filter((x) => answers.care.includes(x.id));
  const n = areas.length, across = ui.width - size.gutter * 2;
  // Four or more hang alternately above and below the stripe, so each stays large enough to recognize.
  const weave = n > 3;
  const each = Math.min(height * (weave ? 0.52 : 0.8), 290, weave ? (across / (n + 1)) * 1.86 : (across + (n - 1) * sp.s8) / Math.max(1, n));
  const dip = answers.worsening === 'no' ? 0 : answers.worsening ? 0.1 : 0.03;
  return (
    <View style={[s.beads, { height }]} accessible accessibilityRole="image" accessibilityLabel={`A close look at your ${careWords(answers.care)}`}>
      {areas.map((x, i) => <Bead key={x.id} index={i} tuck={weave ? each - across / (n + 1) : -sp.s8} drop={dip * height * (1 - Math.abs(i - (n - 1) / 2) / Math.max(1, n)) + (weave ? (i % 2 ? 0.46 : -0.46) * each : 0)}><AreaBead area={x.id} size={each} colors={pickedColors(answers)} edge={white} /></Bead>)}
    </View>
  );
}
function Bead({ index, tuck, drop, children }: { index: number; tuck: number; drop: number; children: React.ReactNode }) {
  const { reduce } = useUi();
  const y = useSharedValue(drop);
  const grow = useSharedValue(reduce ? 1 : 0.4);
  useEffect(() => { y.value = reduce ? drop : withSpring(drop, { stiffness: 90, damping: 16, mass: 1, reduceMotion: ReduceMotion.Never }); }, [drop, reduce, y]);
  useEffect(() => { if (!reduce) grow.value = withDelay(80 + index * 60, withSpring(1, { stiffness: 190, damping: 22, mass: 1, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never); }, [grow, index, reduce]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: grow.value }] }));
  return <Reanimated.View style={[{ marginHorizontal: -Math.max(0, tuck) / 2 }, motion]}>{children}</Reanimated.View>;
}

/* ---------------- the pause ---------------- */

export function CarePauseScreen({ answers, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const sheet = useSheet();
  const h = pauseHero(ui);
  const figure = Math.min((h - pauseFloor(answers, ui).deep) * 0.94, ui.width * 0.6);
  return (
    <Page heroH={heroHeight('care-pause', ui)} scrollY={scrollY} footer={<NextBar label="Carry on without it" onNext={() => next()} />}
      hero={<View style={[s.under, { height: h, paddingBottom: pauseFloor(answers, ui).deep }]}><Pop from={-figure * 0.2}><Person move="reach" size={figure} reduce playing={false} t={useRestPose()} label="A person sitting comfortably" /></Pop></View>}>
      <Txt role="title" accessibilityRole="header">{PAUSE_TITLE}</Txt>
      <View style={s.say}><Txt>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${careWords(answers.care) || 'sore area'}.`}</Txt>
        <Txt role="strong">We’ve left those out of your plan. You can change this any time.</Txt></View>
      <Button kind="soft" label="When to get urgent care" onPress={() => sheet({ title: 'Get help now', body: <UrgentHelp /> })} testID="on4-urgent-care" />
    </Page>
  );
}
function useRestPose() { return useSharedValue(0); }

const s = StyleSheet.create({
  fill: { flex: 1 }, words: { paddingHorizontal: size.gutter, gap: sp.s4 }, head: { flexDirection: 'row', alignItems: 'center' }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  lines: { position: 'absolute', left: 0, top: 0 }, left: { left: sp.s8 }, right: { right: sp.s8 },
  chip: { minHeight: late.target, borderRadius: round.m, paddingHorizontal: sp.s6, paddingVertical: sp.s6, justifyContent: 'center', boxShadow: shadow.low },
  options: { gap: sp.s10 }, pair: { flexDirection: 'row', gap: sp.s10 }, option: { minHeight: size.option, borderRadius: round.l, paddingHorizontal: sp.s16, paddingVertical: sp.s12, justifyContent: 'center' },
  beads: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  under: { alignItems: 'center', justifyContent: 'flex-end' }, say: { gap: sp.s10 },
});
