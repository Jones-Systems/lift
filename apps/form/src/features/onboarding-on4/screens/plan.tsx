// The payoff: the stripe turns the corner and comes down the page, and the first plan hangs from it. The minute
// already done is at the top, movements are the large marks, their sets are the small steps between them, and the
// days ahead are beads on the same line. Each reason is a tag tied to the answer it came from.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import Reanimated, { LinearTransition, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../shared/icons';
import { goalColors } from '../bandShapes';
import { dayName, listWords, type Answers } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { makePlan, moveWords, type Plan, type PlanMove, type Reason } from '../plan';
import { planLayout } from '../shapes/later';
import { easy, edge, round, shadow, size, sp, state, stripe, white } from '../tokens';
import { Button, Pop, Tap, Txt, useUi } from '../ui';
import { late, paint } from './later.tokens';
import { earned } from './laterBadge';
import { MoveFigure } from './laterMove';

export function PlanScreen({ answers, set, next, go, scrollY }: ScreenProps) {
  const ui = useUi();
  const insets = useSafeAreaInsets();
  const plan = makePlan(answers);
  const [open, setOpen] = useState<string | null>(null);
  const [tall, setTall] = useState(0);
  const [foot, setFoot] = useState<number>(size.button);
  const colors = goalColors(answers);
  const layout = planLayout(ui, colors.length);
  const heroH = heroHeight('plan', ui);
  const inset = Math.max(0, (ui.width - size.maxWidth) / 2) + size.gutter;
  // The flow's own stripe reaches the bottom of the first screen; below that the same bands carry on in the page.
  const fold = ui.height - insets.top - size.header - heroH;
  const band = { x: layout.x - inset, thick: layout.thick * (ui.short ? 0.72 : 1), colors: colors.map((c) => stripe[c]) };
  // A row that is opening or closing changes size at once; only its neighbours glide to their new places.
  const [was, setWas] = useState<string | null>(null);
  const toggle = (id: string) => { setWas(open); setOpen(open === id ? null : id); };
  const settle = ui.reduce ? undefined : LinearTransition.springify().stiffness(210).damping(24).mass(1).reduceMotion(ReduceMotion.Never);
  // Behind the button the flow's stripe is enough until the page moves; then this piece takes its place.
  const below = useAnimatedStyle(() => ({ opacity: scrollY.value > 1 ? 1 : 0 }));
  return (
    <Page heroH={heroH} scrollY={scrollY}
      hero={<Days plan={plan} y={layout.topY} from={layout.x} onPress={() => go('week')} />}
      footer={<View onLayout={(e: LayoutChangeEvent) => setFoot(e.nativeEvent.layout.height)}><Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, below]}><Thread band={band} top={-sp.s8} height={foot + sp.s8 + sp.s16 + insets.bottom} /></Reanimated.View><NextBar label="I like it" onNext={() => next()} /></View>}>
      <View onLayout={(e: LayoutChangeEvent) => setTall(e.nativeEvent.layout.height)}>
        {tall > fold ? <Thread band={band} top={fold} height={tall - fold + sp.s20} /> : null}
        <View style={{ marginLeft: layout.mark + sp.s12 }}>
          <Txt role="title" accessibilityRole="header">{plan.name}</Txt>
          <Txt>{`${plan.days.length === 1 ? 'One day' : `${plan.days.length} days`} of ${plan.minutes} minutes, because…`}</Txt>
        </View>
        {plan.leftOut ? <LeftOut plan={plan} indent={layout.mark + sp.s12} onCheck={() => go(plan.unchecked ? 'care-check' : 'care')} /> : null}
        <Reasons reasons={plan.reasons} indent={layout.mark + sp.s12} bleed={inset} onPick={go} />
        <Minute answers={answers} mark={layout.mark} onOffer={() => go('hello')} />
        {plan.moves.map((m, i) => (
          <Reanimated.View key={m.id} layout={m.id === open || m.id === was ? undefined : settle}>
            <Pop index={i + 2} from={26}><Row move={m} open={open === m.id} onOpen={() => toggle(m.id)} onSwap={(index) => set({ swaps: { ...answers.swaps, [m.id]: index } })} mark={layout.mark} /></Pop>
          </Reanimated.View>
        ))}
        <Reanimated.View layout={settle}><Ahead plan={plan} mark={layout.mark} /></Reanimated.View>
      </View>
    </Page>
  );
}

/** Straight bands in the same order and place as the stripe above them. */
function Thread({ band, top, height }: { band: { x: number; thick: number; colors: readonly string[] }; top: number; height: number }) {
  const n = band.colors.length, wide = Math.ceil((n * band.thick) / 2 + 2) * 2;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: band.x - wide / 2, top, width: wide, height, overflow: 'hidden' }}>
      <Svg width={wide} height={height}>{band.colors.map((c, i) => <Rect key={i} x={wide / 2 - (i - (n - 1) / 2) * band.thick * 0.97 - band.thick * 0.51} y={0} width={band.thick * 1.02} height={height} fill={c} />)}</Svg>
    </View>
  );
}

/** The chosen days, threaded on the stripe as it comes in. */
function Days({ plan, y, from, onPress }: { plan: Plan; y: number; from: number; onPress: () => void }) {
  const ui = useUi();
  const n = plan.days.length;
  const left = from + sp.s72, span = ui.width - left - sp.s16;
  const d = Math.max(ui.large ? late.beadSmall : late.beadTiny, Math.min(late.bead * Math.min(1.25, ui.scale), span / n - 2));
  // Seven days on a narrow phone overlap a little, like links, instead of running off the edge.
  const lap = n > 1 ? Math.max(0, (d * n - span) / (n - 1)) : 0;
  const letters = d < late.bead || ui.large ? (n > 5 || ui.large ? 1 : 3) : 3;
  return (
    <View style={{ position: 'absolute', left, top: y - Math.max(d, late.target) / 2 }}>
      <Tap label={`${listWords(plan.days.map(dayName))}. Change your days`} onPress={onPress} testID="on4-plan-days" style={[s.days, { width: span, minHeight: Math.max(d, late.target) }]}>
        {plan.days.map((day, i) => <Pop key={day} index={i} from={-26}><View style={[s.day, { marginLeft: i ? -lap : 0, minWidth: d, minHeight: d, borderRadius: d, borderColor: ui.ink }]}><Txt role="meta">{dayName(day).slice(0, letters)}</Txt></View></Pop>)}
      </Tap>
    </View>
  );
}

function LeftOut({ plan, indent, onCheck }: { plan: Plan; indent: number; onCheck: () => void }) {
  return (
    <View style={[s.leftOut, { marginLeft: indent }]} testID="on4-left-out">
      <Txt>{plan.unchecked ? `One quick question about your ${plan.leftOut} first. Until then, related movements stay out.` : `Anything that uses your ${plan.leftOut} can wait until it’s been checked. What’s left is yours to start with.`}</Txt>
      <Button kind="quiet" label={plan.unchecked ? 'Answer it now' : 'Something changed?'} onPress={onCheck} testID="on4-left-out-change" style={s.near} />
    </View>
  );
}

/** Why this plan, in tags: what you said, and what it did. Tapping one goes back to that question. */
function Reasons({ reasons, indent, bleed, onPick }: { reasons: readonly Reason[]; indent: number; bleed: number; onPick: ScreenProps['go'] }) {
  const ui = useUi();
  // With very large words one whole card fits beside the stripe, with the edge of the next one showing.
  const wide = ui.large ? ui.width - bleed * 2 - indent : late.reason * Math.max(1, ui.scale);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -bleed, marginTop: sp.s10 }} contentContainerStyle={[s.reasons, { paddingLeft: bleed + indent, paddingRight: bleed }]} testID="on4-reasons">
      {reasons.map((r, i) => (
        <Pop key={r.from} index={i + 1} from={14}>
          <Tap label={`${r.because}, so: ${r.so}. Change this answer`} onPress={() => onPick(r.from)} testID={`on4-reason-${r.from}`} style={[s.reason, { width: wide, borderColor: ui.ink, borderWidth: ui.easier ? easy.edge : 0 }]}>
            <Txt role="meta" tone="soft">{r.because}</Txt>
            <Txt role="strong">{r.so}</Txt>
          </Tap>
        </Pop>
      ))}
    </ScrollView>
  );
}

function Minute({ answers, mark, onOffer }: { answers: Answers; mark: number; onOffer: () => void }) {
  const ui = useUi();
  const did = answers.minute === 'done' || answers.minute === 'some';
  const lines = <><Txt role="heading">{answers.minute === 'done' ? 'Your minute: done' : did ? 'Your first try: done' : 'Your one minute'}</Txt>
    <Txt role="meta" tone="soft">{did ? earned(answers).line : 'It’s here whenever you want it'}</Txt></>;
  const badge = <View style={{ width: mark, alignItems: 'center' }}><Ticked did={did} /></View>;
  if (did) return <View style={s.minute} testID="on4-plan-minute">{badge}<View style={s.fill}>{lines}</View></View>;
  return <Tap label="Your one minute. Try it now" onPress={onOffer} testID="on4-plan-minute" style={s.minute}>{badge}<View style={s.fill}>{lines}</View><Icon name="chevron-right" color={ui.ink} /></Tap>;
}
function Ticked({ did }: { did: boolean }) {
  const ui = useUi();
  const v = useSharedValue(ui.reduce ? 1 : 0.2);
  useEffect(() => { if (!ui.reduce) v.value = withDelay(320, withSpring(1, { stiffness: 220, damping: 23, mass: 1, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never); }, [ui.reduce, v]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: v.value }, { rotate: `${(1 - v.value) * -50}deg` }] }));
  return <Reanimated.View style={[s.tick, { backgroundColor: did ? ui.action : white, borderColor: did ? white : ui.ink }, motion]}><Icon name={did ? 'check' : 'plus'} size={28} color={did ? white : ui.ink} /></Reanimated.View>;
}

/* ---------------- one movement ---------------- */

type RowProps = { move: PlanMove; open: boolean; onOpen: () => void; onSwap: (index: number) => void; mark: number };
function Row({ move, open, onOpen, onSwap, mark }: RowProps) {
  const ui = useUi();
  const pop = useSharedValue(0);
  useEffect(() => { if (!ui.reduce && open) pop.value = withSequence(withTiming(1, { duration: 90, reduceMotion: ReduceMotion.Never }), withSpring(0, { stiffness: 260, damping: 25, mass: 1, reduceMotion: ReduceMotion.Never })); }, [open, move.chosen, pop, ui.reduce]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + pop.value * 0.1 }, { scaleY: 1 - pop.value * 0.12 }] }));
  return (
    <View testID={`on4-row-${move.id}`}>
      <Tap label={`${move.name}, ${moveWords(move)}. ${open ? 'Close' : 'Open for how to do it, sets and swaps'}`} onPress={onOpen} testID={`on4-plan-${move.id}`} style={s.row}>
        <Reanimated.View style={[s.mark, { width: mark, height: mark, borderRadius: mark / 2, borderColor: open ? ui.action : ui.easier ? ui.ink : white, borderWidth: edge.bold }, motion]}><MoveFigure move={move} size={mark * 0.86} reduce={ui.reduce} still /></Reanimated.View>
        <View style={s.fill}>
          <Txt role="heading">{move.name}</Txt>
          <Txt role="meta" tone="soft">{moveWords(move)}</Txt>
          {move.easier ? <Txt role="meta" tone="good">A gentler version</Txt> : null}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={ui.ink} />
      </Tap>
      <View style={s.under}>
        <View style={[s.rungs, { width: mark }]}>{move.sets.map((_, i) => <View key={i} style={s.rung} />)}</View>
        {open ? <View style={s.fill}><Detail move={move} onSwap={onSwap} /></View> : null}
      </View>
    </View>
  );
}
function Detail({ move, onSwap }: { move: PlanMove; onSwap: (index: number) => void }) {
  const ui = useUi();
  const v = useSharedValue(ui.reduce ? 1 : 0);
  // Unrolls from the stripe's side. Everything is there and tappable from the first frame.
  useEffect(() => { if (!ui.reduce) v.value = withSpring(1, { stiffness: 210, damping: 23, mass: 1, reduceMotion: ReduceMotion.Never }); }, [ui.reduce, v]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - v.value) * -34 }, { scaleX: 0.86 + v.value * 0.14 }, { scaleY: 0.94 + v.value * 0.06 }] }));
  const [w, setW] = useState(0);
  const figure = Math.min(w * 0.78, 210);
  return (
    <Reanimated.View style={[s.detail, { borderColor: ui.ink, borderWidth: ui.easier ? easy.edge : 0 }, motion]} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} testID={`on4-detail-${move.id}`}>
      <View style={[s.figure, { minHeight: figure * 1.1 }]}>{w ? <Swapped name={move.name}><MoveFigure key={move.name} move={move} size={figure} reduce={ui.reduce} label={`A person doing the ${move.name.toLowerCase()}`} /></Swapped> : null}</View>
      <View style={s.cues}>{move.cues.map((x, i) => <View key={x} style={s.cue}><View style={[s.dot, { backgroundColor: ui.action }]}><Txt role="meta" tone="white">{i + 1}</Txt></View><Txt role="strong" style={s.fill}>{x}</Txt></View>)}</View>
      <View style={s.sets}>{move.sets.map((x, i) => (
        <Pop key={i} index={i} from={12} style={s.grow}><View style={s.set}><Txt role="meta" tone="soft" align="center">{`Set ${i + 1}`}</Txt><Txt role="heading" align="center">{move.unit === 'reps' ? x.reps : `${x.reps} ${move.unit === 'steps' ? 'steps' : 'breaths'}`}</Txt><Txt role="meta" align="center">{x.load}</Txt></View></Pop>))}
      </View>
      <Txt>{move.why}</Txt>
      {move.choices.length > 1 ? <View style={s.swaps} accessibilityRole="radiogroup" accessibilityLabel="Swap this movement">
        <Txt role="strong">Rather do another version?</Txt>
        {move.choices.map((x) => { const on = x.index === move.chosen; return (
          <Tap key={x.index} role="radio" on={on} label={`${x.name}. ${x.note}`} onPress={() => onSwap(x.index)} testID={`on4-swap-${move.id}-${x.index}`} style={[s.swap, { backgroundColor: on ? ui.action : paint.tile, borderColor: ui.ink, borderWidth: ui.easier ? easy.edge : 0 }]}>
            <View style={s.fill}><Txt role="strong" tone={on ? 'white' : 'ink'}>{x.name}</Txt><Txt role="meta" tone={on ? 'white' : 'soft'}>{x.note}</Txt></View>
            {on ? <Icon name="check" size={20} color={white} /> : null}
          </Tap>); })}
      </View> : null}
    </Reanimated.View>
  );
}
/** A swap drops the new version in with a little weight. */
function Swapped({ name, children }: { name: string; children: React.ReactNode }) {
  const { reduce } = useUi();
  const v = useSharedValue(1);
  const [first] = useState(name);
  useEffect(() => { if (reduce || name === first) return; v.value = 0; v.value = withSpring(1, { stiffness: 240, damping: 24, mass: 1, reduceMotion: ReduceMotion.Never }); }, [name, first, reduce, v]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - v.value) * -38 }, { scaleX: 1.12 - v.value * 0.12 }, { scaleY: 0.86 + v.value * 0.14 }] }));
  return <Reanimated.View style={motion}>{children}</Reanimated.View>;
}

/** The days ahead, as beads further down the same line. */
function Ahead({ plan, mark }: { plan: Plan; mark: number }) {
  const ui = useUi();
  const [first, ...later] = plan.days;
  if (!first) return null;
  return (
    <View style={s.ahead} testID="on4-ahead">
      <View style={{ marginLeft: mark + sp.s12 }}><Txt role="heading">This week</Txt></View>
      {plan.days.map((day, i) => (
        <View key={day} style={s.aheadRow}>
          <View style={{ width: mark, alignItems: 'center' }}><View style={[s.aheadBead, { backgroundColor: i ? white : ui.action, borderColor: i ? ui.ink : white }]}><Txt role="meta" tone={i ? 'ink' : 'white'}>{dayName(day).slice(0, 1)}</Txt></View></View>
          <View style={s.fill}><Txt role="strong">{dayName(day)}</Txt><Txt role="meta" tone="soft">{i === 0 ? `${plan.name}, ${plan.minutes} minutes` : i === later.length && later.length > 1 ? 'Once more, a little more sure of it' : i > 1 ? 'And again, at your own pace' : `Again, adjusted to how ${dayName(plan.days[0])} felt`}</Txt></View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, near: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  days: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }, day: { alignItems: 'center', justifyContent: 'center', backgroundColor: white, borderWidth: edge.thin },
  leftOut: { backgroundColor: state.careSoft, borderRadius: round.m, paddingHorizontal: sp.s16, paddingTop: sp.s12, marginTop: sp.s10 },
  reasons: { gap: sp.s8, paddingBottom: sp.s8 }, reason: { flexGrow: 1, minHeight: late.reasonTall, backgroundColor: white, borderRadius: round.m, paddingHorizontal: sp.s12, paddingVertical: sp.s10, gap: sp.s2, boxShadow: shadow.low },
  minute: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: late.doneMark, marginTop: sp.s6, marginBottom: sp.s16 },
  tick: { width: late.doneMark, height: late.doneMark, borderRadius: late.doneMark / 2, borderWidth: edge.bold, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp.s12 }, mark: { backgroundColor: white, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: shadow.low },
  under: { flexDirection: 'row', gap: sp.s12 }, rungs: { alignItems: 'center', gap: late.rungGap, paddingVertical: sp.s8 }, rung: { width: late.tag, height: late.rung, borderRadius: late.rung, backgroundColor: white },
  detail: { backgroundColor: white, borderRadius: round.l, padding: sp.s12, gap: sp.s12, marginTop: sp.s10, marginBottom: sp.s20, marginRight: -sp.s10, boxShadow: shadow.lift, transformOrigin: 'left top' }, figure: { alignItems: 'center' },
  cues: { gap: sp.s8 }, cue: { flexDirection: 'row', gap: sp.s8, alignItems: 'flex-start' }, dot: { minWidth: sp.s24, minHeight: sp.s24, borderRadius: sp.s12, alignItems: 'center', justifyContent: 'center' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 }, set: { minWidth: late.setTile, borderRadius: round.m, backgroundColor: paint.tile, paddingHorizontal: sp.s2, paddingVertical: sp.s8 },
  swaps: { gap: sp.s8 }, swap: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, borderRadius: round.m, minHeight: late.nudge, paddingHorizontal: sp.s16, paddingVertical: sp.s8 },
  ahead: { gap: sp.s12, marginTop: sp.s8 }, aheadRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s12 }, aheadBead: { minWidth: late.beadSmall, minHeight: late.beadSmall, borderRadius: late.beadSmall, borderWidth: edge.thin, alignItems: 'center', justifyContent: 'center' },
});
