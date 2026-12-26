// What lies on the floor of each step: the choices. Each tap changes the answers and gives the host something to do.
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import type { DayKey } from '../shared/controls/model';
import * as M from './model';
import { MOVES, type MoveId } from './moves';
import { GUIDES } from './stage/stills';
import { color, motion, size, space } from './tokens';
import { Choices, Pill, Quiet, Round, Row, Strip, T, useGrow, useKit, useSpring } from './ui';

const native = Platform.OS !== 'web';
export type PanelProps = {
  answers: M.Answers; /** Nothing on the stage moves by itself. */ still: boolean; /** Places can be tapped on the host. */ spots: boolean;
  /** Takes the answer, and what the host says back: the line for that answer, or these words. */
  tell: (next: M.Answers, key: M.MentionKey | null, words?: string) => void;
  show: (act: MoveId, more?: { yaw?: number; reps?: number; pace?: number; side?: number }) => void;
};

export function LookPanel({ answers, tell, show, onOutfit }: PanelProps & { onOutfit: () => void }) {
  const { small } = useKit();
  return (
    <>
      <Row middle gap={space.s6}>{M.LOOKS.map((l) => <Pill key={l.id} wide label={l.title} on={answers.look === l.id} onPress={() => { tell({ ...answers, look: l.id }, 'look'); show('offer'); }} say={`${l.title}. ${l.detail}`} testID={`on2-look-${l.id}`} lead={small ? null : <T role={l.id === 'easy' ? 'heading' : 'strong'} tone={answers.look === l.id ? 'light' : 'action'}>Aa</T>} />)}</Row>
      <Row middle gap={space.s14}>{M.OUTFITS.map((o) => <Swatch key={o.id} id={o.id} label={o.label} on={answers.outfit === o.id} onPress={() => { if (o.id !== answers.outfit) onOutfit(); tell({ ...answers, outfit: o.id }, 'outfit'); }} />)}</Row>
    </>
  );
}
/** Who moves with you: a small portrait in the colours they wear. */
function Swatch({ id, label, on, onPress }: { id: M.Outfit; label: string; on: boolean; onPress: () => void }) {
  const { skin } = useKit(), up = useSpring(on);
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`The guide in the ${label.toLowerCase()} shirt`} onPress={onPress} style={s.swatchBox} testID={`on2-outfit-${id}`}>
      <Animated.View style={[s.swatch, { backgroundColor: color.sunSoft, borderColor: on ? skin.ink : color.cream, transform: [{ scale: up.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.06] }) }] }]}><Image source={GUIDES[id]} style={s.face} accessibilityIgnoresInvertColors /></Animated.View>
      <T role="small" tone={on ? 'ink' : 'soft'}>{label}</T>
    </Pressable>
  );
}

export function GoalPanel({ answers, tell, show }: PanelProps) {
  return <Choices rows={2}>{M.GOALS.map((g) => <Pill key={g.id} label={g.title} say={`${g.title}. ${g.detail}`} on={answers.goal === g.id} onPress={() => { tell({ ...answers, goal: g.id }, 'goal'); show(g.move, { reps: 3 }); }} testID={`on2-goal-${g.id}`} />)}</Choices>;
}

export function ExperiencePanel({ answers, tell, show }: PanelProps) {
  return <View style={s.stack}>{M.EXPERIENCES.map((e, i) => <View key={e.id} style={{ marginLeft: space.s20 * i, marginRight: space.s20 * (2 - i) }}><Pill label={e.title} detail={e.detail} on={answers.experience === e.id} onPress={() => { tell({ ...answers, experience: e.id }, 'experience'); show(e.move, { reps: 3 }); }} testID={`on2-experience-${e.id}`} /></View>)}</View>;
}

const ARC = [6, 3, 1, 0, 1, 3, 6], REST_MS = 2200, STROLL = 0.13, LONGEST_MS = 6000, PACE = 1.9, YAW = 34;
/** One quick repeat of something like what they came for, standing on the same spot all week. */
const DAY_MOVE: Readonly<Record<M.Goal, MoveId>> = { everyday: 'squat', stronger: 'front-squat', muscle: 'biceps-curl', family: 'lift-up', steady: 'sit-to-stand', joints: 'reach-press' };
/** The week as an arc of stepping stones. A small sun hops along it while the host lives each day: a rep, or a rest. */
export function WeekPanel({ answers, tell, show, still, listen }: PanelProps & { /** Called when the host finishes a repeat. */ listen: { current: (() => void) | null } }) {
  const grow = useGrow()('small'), week = M.weekView(answers), [at, setAt] = useState<number | null>(null), hop = useRef(new Animated.Value(0)).current, latest = useRef({ answers, show });
  latest.current = { answers, show };
  const key = answers.days.join(), wide = grow > 1.5;
  useEffect(() => {
    if (still || wide) return undefined;
    let day = 0, timer: ReturnType<typeof setTimeout>;
    const step = () => {
      clearTimeout(timer); listen.current = null; const { answers: a, show: ask } = latest.current;
      if (day > 6) { setAt(null); ask('rest', { yaw: 12 }); return; }
      const kind = M.weekView(a)[day].kind, lively = kind !== 'rest', side = (day - 3) / 3 * STROLL; setAt(day);
      Animated.spring(hop, { toValue: day, ...motion.step, useNativeDriver: native }).start(); day += 1;
      // A strength day or a walk lasts exactly as long as the host's repeat; a rest day passes quietly.
      if (lively) { ask(kind === 'walk' ? 'march' : a.goal ? DAY_MOVE[a.goal] : 'squat', { reps: 1, pace: kind === 'walk' ? 1 : PACE, yaw: kind === 'walk' ? 58 : YAW, side }); listen.current = step; } else ask('sit', { reps: 1, side });
      timer = setTimeout(step, lively ? LONGEST_MS : REST_MS);
    };
    timer = setTimeout(step, 500); return () => { clearTimeout(timer); listen.current = null; };
  }, [key, still, wide, hop, listen]);
  const [span, setSpan] = useState(0), cell = span / 7, advice = M.adviceFor(answers), all = [0, 1, 2, 3, 4, 5, 6];
  return (
    <>
      <View style={[s.week, wide && s.weekWrap]} onLayout={(e) => setSpan(e.nativeEvent.layout.width)}>
        {week.map((d, i) => <Day key={d.day} d={d} on={d.kind === 'strength'} now={at === i} drop={wide ? 0 : ARC[i]} fixed={!wide} onPress={() => tell(M.toggleDay(answers, d.day as DayKey), 'days')} />)}
        {span && !still && !wide && at !== null ? <Animated.View pointerEvents="none" style={[s.sun, { transform: [{ translateX: hop.interpolate({ inputRange: all, outputRange: all.map((i) => cell * (i + 0.5) - size.bead / 2) }) }, { translateY: hop.interpolate({ inputRange: all.flatMap((i) => (i < 6 ? [i, i + 0.5] : [i])), outputRange: all.flatMap((i) => (i < 6 ? [ARC[i], ARC[i] - motion.hop * 1.6] : [ARC[i]])) }) }] }]} /> : null}
      </View>
      <T role="small" center tone="soft">{at === null ? advice ?? 'Tap a day to add it or take it away.' : `${week[at].name}: ${week[at].text}`}</T>
      <Row middle>{M.MINUTE_CHOICES.map((m) => <Pill key={m.minutes} third label={`${m.minutes} min`} say={`${m.title}. ${m.detail}`} on={answers.minutes === m.minutes} onPress={() => tell({ ...answers, minutes: m.minutes }, 'minutes')} testID={`on2-minutes-${m.minutes}`} lead={<Dial share={m.minutes / 60} on={answers.minutes === m.minutes} />} />)}</Row>
    </>
  );
}
function Day({ d, on, now, drop, fixed, onPress }: { d: M.WeekDay; on: boolean; now: boolean; drop: number; fixed: boolean; onPress: () => void }) {
  const { skin, easy } = useKit(), up = useSpring(now, motion.pop), set = useSpring(on);
  return (
    <Animated.View style={[fixed ? s.day : null, {  transform: [{ translateY: Animated.add(drop, up.interpolate({ inputRange: [0, 1], outputRange: [0, space.s4] })) }, { scale: set.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }] }]}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${d.name}. ${d.text}`} onPress={onPress} testID={`on2-day-${d.day}`}
        style={[s.stone, !fixed && s.stoneWide, { backgroundColor: on ? skin.chosen : skin.veil, borderColor: on ? skin.chosen : skin.edge, borderWidth: easy ? size.edgeEasy : size.edge }]}>
        <T role="small" tone={on ? 'light' : 'ink'}>{d.short}</T>
      </Pressable>
    </Animated.View>
  );
}
/** A little clock face filled by the minutes. */
function Dial({ share, on }: { share: number; on: boolean }) {
  const { skin } = useKit(), d = size.iconS + 2;
  return <View style={[s.dial, { width: d, height: d, borderRadius: d / 2, borderColor: on ? color.onChosen : skin.action }]}><View style={[s.dialFill, { height: `${share * 100}%`, backgroundColor: on ? color.sun : skin.action }]} /></View>;
}

export function KitPanel({ answers, tell, show }: PanelProps) {
  const alone = answers.place !== null && answers.kit.length === 0;
  return (
    <>
      <Choices>{M.PLACES.map((p) => <Pill key={p.id} label={p.title} say={`${p.title}. ${p.detail}`} on={answers.place === p.id} onPress={() => { tell(M.choosePlace(answers, p.id), 'place'); show('offer'); }} testID={`on2-place-${p.id}`} />)}</Choices>
      {answers.place ? (
        <Choices rows={2}>{[
          ...M.KIT.map((k) => { const has = answers.kit.includes(k.id); return <Pill key={k.id} many label={k.label} on={has} onPress={() => { const next = M.toggleKit(answers, k.id); tell(next, 'kit', M.kitLine(next, k.id, !has)); show(has ? 'rest' : k.move, { reps: 2 }); }} testID={`on2-kit-${k.id}`} />; }),
          <Pill key="me" many label={M.JUST_ME.label} on={alone} onPress={() => { tell(M.chooseJustMe(answers), 'kit', M.kitLine(answers, 'me', true)); show(M.JUST_ME.move, { reps: 2 }); }} testID="on2-kit-none" />,
        ]}</Choices>
      ) : null}
    </>
  );
}

const BEHIND: readonly M.InjuryArea[] = ['upper-back', 'lower-back'];
export function CarePanel({ answers, tell, show, spots, onBack }: PanelProps & { onBack: (back: boolean) => void }) {
  const { care } = answers, grow = useGrow()('strong');
  const chips = M.AREAS.map((a) => { const on = care.areas.includes(a.key); return <Pill key={a.key} many label={a.label} on={on} onPress={() => { tell(M.toggleArea(answers, a.key), 'care'); if (!on) onBack(BEHIND.includes(a.key)); }} testID={`on2-area-${a.key}`} />; });
  return (
    <>
      <Row middle><Pill label="Nothing right now" on={care.none} onPress={() => { tell(M.chooseNoCare(answers), 'care'); onBack(false); show('proud'); }} testID="on2-area-none" /></Row>
      {spots && grow < 1.5 ? <Strip>{chips}</Strip> : <Row middle>{chips}</Row>}
    </>
  );
}
export function CheckPanel({ answers, tell, show }: PanelProps) {
  return <View style={s.stack}>{M.CHECK_CHOICES.map((c) => <Pill key={c.id} label={c.title} on={answers.care.worsening === c.id} onPress={() => { tell(M.answerWorsening(answers, c.id), 'worsening'); show('heart'); }} testID={`on2-check-${c.id}`} />)}</View>;
}
export function PausePanel() { return <T role="body" center>{M.PAUSE_KEPT}</T>; }

export function AboutPanel({ answers, tell, show, onNoBody }: PanelProps & { onNoBody: () => void }) {
  const { small } = useKit();
  return (
    <>
      <Choices>{M.AGES.map((a) => <Pill key={a.id} label={a.id === '70plus' ? '70+' : a.label} say={a.label} on={answers.ageBand === a.id} onPress={() => { tell({ ...answers, ageBand: a.id, ageSkipped: false }, 'ageBand'); show('stretch'); }} testID={`on2-age-${a.id}`} />)}</Choices>
      {M.asksDumbbells(answers) ? (
        <View style={s.weights}>
          <T role="strong" center>Your lightest dumbbells</T>
          <Row middle gap={small ? space.s4 : space.s10}>
            <Round icon="minus" label="Lighter" onPress={() => { tell(M.stepDumbbell(answers, -1), 'dumbbellKg'); show('biceps-curl', { reps: 2 }); }} testID="on2-lighter" />
            <View style={[s.pair, small && s.pairSmall]} accessible accessibilityLiveRegion="polite"><T role="name" center testID="on2-pair">{answers.dumbbellKg === null ? 'Not sure' : M.pairLabel(answers.dumbbellKg, answers.unit)}</T></View>
            <Round icon="plus" label="Heavier" onPress={() => { tell(M.stepDumbbell(answers, 1), 'dumbbellKg'); show('biceps-curl', { reps: 2 }); }} testID="on2-heavier" />
            <Row gap={space.s4} style={s.units}>{(['kg', 'lb'] as const).map((u) => <Pill key={u} label={u} say={u === 'kg' ? 'Kilograms' : 'Pounds'} on={answers.unit === u} onPress={() => tell({ ...answers, unit: u }, null)} testID={`on2-unit-${u}`} />)}</Row>
          </Row>
        </View>
      ) : null}
      <Row middle><Quiet label="Why no height or weight?" mark onPress={onNoBody} testID="on2-why-body" /></Row>
    </>
  );
}

export function PlanPanel({ plan, picked, onPick, onHow, onSwap, onReasons }: { plan: M.Plan; picked: number; onPick: (i: number) => void; onHow: () => void; onSwap: () => void; onReasons: () => void }) {
  const { small } = useKit();
  const move = plan.moves[Math.min(picked, plan.moves.length - 1)];
  return (
    <>
      <View style={s.moveHead}>
        <View style={s.moveWords}><T role="name" testID="on2-move">{move.name}</T><T role="small">{M.doseText(move)}</T></View>
        <View style={s.time} accessible accessibilityLabel={`${plan.minutes} minutes in all`}><Dial share={plan.minutes / 60} on={false} /><T role="small">{plan.minutes} min</T></View>
      </View>
      {small ? null : <T role="body" tone="soft" testID="on2-move-why">{move.why}</T>}
      <Row gap={space.s0} style={s.links}><Quiet label="How to" icon="list" onPress={onHow} testID="on2-how" />{move.swaps.length ? <Quiet label="Swap" icon="repeat" onPress={onSwap} testID="on2-swap-open" /> : null}<Quiet label={small ? 'Why?' : 'Why this plan'} mark onPress={onReasons} testID="on2-reasons-open" /></Row>
      <Strip>
        {plan.moves.map((m, i) => <Pill key={`${m.base}${i}`} label={m.name} say={`Move ${i + 1} of ${plan.moves.length}. ${m.name}. ${M.doseText(m)}`} on={picked === i} onPress={() => onPick(i)} lead={<Number n={i + 1} on={picked === i} />} testID={`on2-plan-${i}`} />)}
      </Strip>
    </>
  );
}
function Number({ n, on }: { n: number; on: boolean }) { return <View style={[s.number, { backgroundColor: on ? color.sun : color.sunSoft }]}><T role="small">{n}</T></View>; }

export function ReadyPanel({ answers, tell, show, plan, next }: PanelProps & { plan: M.Plan; next: DayKey | null }) {
  const { small } = useKit(), { start } = answers, days = M.weekView(answers).filter((d) => d.kind === 'strength');
  return (
    <>
      {small ? null : <View style={s.moveHead}><Icon name="calendar-check" size={size.icon} color={color.action} /><View style={s.moveWords}><T role="strong">{plan.name}, {plan.minutes} minutes</T><T role="small" tone="soft">{days.length ? `Coming up: ${days.map((d) => d.short).join(', ')}` : 'Pick your days any time'}{next && start.when === 'next' ? `. Next on ${M.daysPhrase([next])}` : ''}</T></View></View>}
      <Choices>{M.WHENS.map((w) => <Pill key={w.id} label={w.title} say={`${w.title}. ${w.detail}`} on={start.when === w.id} onPress={() => { tell({ ...answers, start: { ...start, when: w.id } }, 'when'); show(w.id === 'today' ? 'cheer' : 'wave'); }} testID={`on2-when-${w.id}`} />)}</Choices>
      {start.when ? <>
        <T role="small" center>Shall I remind you?</T>
        <Choices>{M.REMINDERS.map((r) => <Pill key={r.id} label={r.id === 'none' ? 'No' : r.title.replace(' nudge', '')} say={`${r.title}. ${r.detail}`} icon={r.id === 'none' ? 'bell-off' : 'bell'} on={start.remind === r.id} onPress={() => { tell({ ...answers, start: { ...start, remind: r.id } }, 'remind'); show('offer'); }} testID={`on2-remind-${r.id}`} />)}</Choices>
      </> : null}
    </>
  );
}
export const cues = (id: MoveId) => MOVES[id].cues;

const s = StyleSheet.create({
  stack: { gap: space.s8 },
  swatchBox: { alignItems: 'center', minWidth: size.tap, gap: space.s6 }, swatch: { width: size.swatch, height: size.swatch, borderRadius: size.swatch / 2, borderWidth: size.ring, overflow: 'hidden' }, face: { width: '100%', height: '100%' },
  week: { flexDirection: 'row', paddingTop: size.bead + space.s8, paddingBottom: ARC[0] }, weekWrap: { flexWrap: 'wrap', gap: space.s8, justifyContent: 'center' }, day: { flex: 1 }, stone: { minHeight: size.tap, borderRadius: size.round, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s2 },
  stoneWide: { paddingHorizontal: space.s14 },
  sun: { position: 'absolute', left: 0, top: space.s4, width: size.bead, height: size.bead, borderRadius: size.bead / 2, backgroundColor: color.sun, borderWidth: size.ring, borderColor: color.coral },
  dial: { borderWidth: size.edgeEasy, overflow: 'hidden', justifyContent: 'flex-end' }, dialFill: { width: '100%' },
  weights: { gap: space.s8 }, pair: { minWidth: size.pair }, pairSmall: { minWidth: size.tap }, units: { marginLeft: space.s6 },
  moveHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, time: { flexDirection: 'row', alignItems: 'center', gap: space.s6 }, moveWords: { flex: 1, gap: space.s2 },
  links: { marginHorizontal: -space.s12 }, number: { minWidth: size.mark, minHeight: size.mark, borderRadius: size.mark / 2, alignItems: 'center', justifyContent: 'center' },
});
