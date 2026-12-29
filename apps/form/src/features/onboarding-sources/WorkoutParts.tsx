// What the first workout is drawn with. One idea holds it together: a rep is a mark. Marks are open before a set,
// fill as it is logged, and at the end the same marks gather into a picture of the work, one for every rep done.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { motionEasing } from '../shared/motion';
import { countOf, DAY_NAMES, DAY_SHORT, loadText, midName, type Move, type Part, type SetPlan } from './model';
import { StopSigns } from './questions';
import { FONT_SET, PAPER, R, S, SIZE, TIME, TYPE } from './tokens';
import { Button, Label, Settle, SourceLink, Txt, UndoLine, useGrow, useLook } from './ui';
import { LIGHT, PACE, W } from './workout.tokens';

/** One logged set, kept with the name it was done under, so a later swap never rewrites it. */
export type Logged = Readonly<{ part: Part; set: number; name: string; load: Move['load']; unit: Move['unit']; value: SetPlan }>;
export type WorkRow = Readonly<{ name: string; unit: Move['unit']; load: Move['load']; sets: readonly SetPlan[] }>;

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const spokenClock = (seconds: number) => { const m = Math.floor(seconds / 60), r = seconds % 60; return [m ? countOf(m, 'minute') : '', r || !m ? countOf(r, 'second') : ''].filter(Boolean).join(' '); };
const circle = (x: number, y: number, r: number) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(r * 2).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-r * 2).toFixed(2)} 0`;
const noise = (n: number) => { const x = Math.sin(n * 91.7 + 4.3) * 24634.6345; return x - Math.floor(x); };
const between = (x: number) => Math.min(1, Math.max(0, x));

/** The light behind the page. While you rest it rises from the foot of the screen; when it reaches the top you are ready. */
export function RisingLight({ level, height, tone, breathing, pulse = 0, ms = PACE.second }: { level: number; height: number; tone: 'rest' | 'done'; breathing: boolean; /** Counts logged sets: each new one sends the light up once, then it settles. */ pulse?: number; ms?: number }) {
  const { calm, easy } = useLook(), id = `sources-rise-${useId().replace(/[^a-z0-9]/gi, '')}`, y = useSharedValue(calm ? level : 0), breath = useSharedValue(0), swell = useSharedValue(0), seen = useRef(pulse);
  const body = tone === 'rest' ? (easy ? LIGHT.easyRest : LIGHT.rest) : easy ? LIGHT.easyDone : LIGHT.done, crest = tone === 'rest' ? (easy ? LIGHT.easyCrest : LIGHT.restCrest) : easy ? LIGHT.easyDoneCrest : LIGHT.doneCrest;
  useEffect(() => { y.value = calm ? level : withTiming(level, { duration: ms, easing: ms > PACE.second ? motionEasing.inOut : motionEasing.linear }); }, [level, ms, calm, y]);
  useEffect(() => {
    if (!breathing || calm) { cancelAnimation(breath); breath.value = withTiming(0, { duration: calm ? 0 : TIME.turn }); return undefined; }
    breath.value = withRepeat(withTiming(1, { duration: PACE.breath, easing: motionEasing.inOut }), -1, true);
    return () => cancelAnimation(breath);
  }, [breathing, calm, breath]);
  useEffect(() => {
    if (pulse > seen.current && !calm) swell.value = withSequence(withTiming(1, { duration: PACE.swell, easing: motionEasing.out }), withTiming(0, { duration: PACE.settle, easing: motionEasing.inOut }));
    seen.current = pulse;
  }, [pulse, calm, swell]);
  const style = useAnimatedStyle(() => { const at = Math.min(1, y.value + swell.value * W.swell * (1 - y.value)); return { transform: [{ translateY: (1 - at) * height - at * W.crest * W.past - breath.value * W.breath * (y.value > 0 ? 1 : 0) }] }; }, [height]);
  const total = height + W.crest * (W.past + 0.2), edge = W.crest / total;
  return (
    <View style={[StyleSheet.absoluteFill, s.clip]} pointerEvents="none" aria-hidden>
      <Reanimated.View style={[{ height: total }, style]}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
          <Defs><LinearGradient id={id} x1={0} y1={0} x2={0} y2={1}><Stop offset="0" stopColor={crest} stopOpacity={0} /><Stop offset={edge * 0.8} stopColor={crest} stopOpacity={0.85} /><Stop offset={edge * 1.9} stopColor={body} stopOpacity={0.96} /><Stop offset="1" stopColor={body} stopOpacity={0.9} /></LinearGradient></Defs>
          <Rect x={0} y={0} width={100} height={100} fill={`url(#${id})`} />
        </Svg>
      </Reanimated.View>
    </View>
  );
}

/** Pages of one movement pass sideways, in the direction you moved. Rest comes up from below. */
export function Slide({ from, children, style }: { from: 'left' | 'right' | 'below'; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useLook(), p = useSharedValue(calm ? 1 : 0);
  useEffect(() => { p.value = calm ? 1 : withTiming(1, { duration: PACE.slide, easing: motionEasing.sheet }); }, [p, calm]);
  const move = useAnimatedStyle(() => ({ opacity: W.faint + (1 - W.faint) * p.value, transform: [{ translateX: from === 'below' ? 0 : (from === 'left' ? -1 : 1) * (1 - p.value) * W.slide }, { translateY: from === 'below' ? (1 - p.value) * W.drop : 0 }] }), [from]);
  return <Reanimated.View style={[style, move]}>{children}</Reanimated.View>;
}

/** Large marks for movements, their sets as small steps on the way to the next one. Any mark can be opened at any time. */
export function Track({ moves, index, isLogged, skipped, onGo }: { moves: readonly Move[]; index: number; isLogged: (part: Part, set: number) => boolean; skipped: readonly Part[]; onGo: (index: number) => void }) {
  const { palette: c, scale } = useLook(), k = Math.min(scale, W.markCap), [width, setWidth] = useState(0), scroll = useRef<ScrollView | null>(null);
  const most = Math.max(...moves.map((m) => m.sets.length)), cell = Math.max(W.trackCell, W.mark * k + most * (W.step + W.stepGap) + S.s8, width / moves.length);
  useEffect(() => { scroll.current?.scrollTo({ x: Math.max(0, cell * (index + 0.5) - width / 2), animated: true }); }, [index, cell, width]);
  return (
    <ScrollView ref={scroll} horizontal scrollEnabled={cell * moves.length > width + 1} showsHorizontalScrollIndicator={false} style={s.trackScroll} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityLabel="Movements">
      {width ? moves.map((m, i) => {
        const count = m.sets.filter((_, n) => isLogged(m.part, n)).length, done = count >= m.sets.length, out = skipped.includes(m.part), now = i === index, size = W.mark * k;
        return (
          <Pressable key={m.part} testID={`sources-track-${m.part}`} accessibilityRole="button" aria-selected={now} accessibilityLabel={`Movement ${i + 1} of ${moves.length}: ${m.name}. ${out ? 'Left out today' : `${count} of ${countOf(m.sets.length, 'set')} logged`}`} onPress={() => onGo(i)} style={[s.trackCell, { width: cell }]}>
            <View style={[s.trackMark, { width: size, height: size, borderColor: now ? c.mark : done ? c.markQuiet : c.ring, backgroundColor: now ? c.mark : done ? c.markQuiet : 'transparent' }]}>
              {done ? <Icon name="check" size="inline" color={c.page} /> : out ? <Icon name="minus" size="inline" color={now ? c.page : c.soft} /> : <Label role="metaStrong" color={now ? c.page : c.ink} style={{ fontSize: W.markText * k, lineHeight: size - SIZE.stroke * 2 }}>{i + 1}</Label>}
            </View>
            <View style={s.trackSteps}>{m.sets.map((_, n) => <Step key={n} on={isLogged(m.part, n)} color={isLogged(m.part, n) ? (now ? c.mark : c.markQuiet) : out ? c.ghost : c.ring} />)}</View>
          </Pressable>
        );
      }) : <View style={s.trackCell} />}
    </ScrollView>
  );
}
function Step({ on, color }: { on: boolean; color: string }) {
  const { calm } = useLook(), p = useSharedValue(on ? 1 : 0);
  useEffect(() => { p.value = withTiming(on ? 1 : 0, { duration: calm ? 0 : PACE.log, easing: motionEasing.out }); }, [on, calm, p]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 0.62 + p.value * 0.5 }] }));
  return <Reanimated.View style={[s.step, { backgroundColor: color }, style]} />;
}

/** One open mark for each rep. Logging fills them from left to right. */
function Marks({ count, width, on, ring, fill }: { count: number; width: number; on: boolean; ring: string; fill: string }) {
  const t = useGrow(on, PACE.log), pitch = Math.min(W.repPitch, width / count), r = Math.min(W.repMark, pitch * 0.38), y = W.marksRow / 2;
  const open: string[] = [], full: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const x = pitch * (i + 0.5), p = on ? between((t * (count + 4) - i) / 4) : 0;
    open.push(circle(x, y, r));
    if (p > 0) full.push(circle(x, y, (r + 1) * (p < 0.6 ? p * 1.9 : 1.14 - (p - 0.6) * 0.35)));
  }
  return <Svg width={width} height={W.marksRow}><Path d={open.join('')} fill="none" stroke={ring} strokeWidth={Math.min(1.8, r * 0.4)} /><Path d={full.join('')} fill={fill} /></Svg>;
}

type SetRowProps = {
  move: Move; focus: number; valueOf: (set: number) => SetPlan; isLogged: (set: number) => boolean; onFocus: (set: number) => void; onChange: (set: number, value: SetPlan) => void; onUndo: (set: number) => void;
};
/** Sets go sideways. The one in hand is open and can be adjusted; a logged one turns to paper, with Undo on it. */
export function SetRow(props: SetRowProps) {
  const { scale, large } = useLook(), k = Math.min(scale, 1.4), [width, setWidth] = useState(0), scroll = useRef<ScrollView | null>(null), n = props.move.sets.length;
  const narrow = W.setNarrow * k, wide = large ? width : Math.max(Math.min(width, W.setWide * Math.min(k, W.setWideCap)), width - (n - 1) * (narrow + S.s8));
  useEffect(() => { scroll.current?.scrollTo({ x: Math.max(0, props.focus * (narrow + S.s8) - (width - wide) / 2), animated: true }); }, [props.focus, narrow, wide, width]);
  return (
    <ScrollView ref={scroll} testID="sources-workout-sets" horizontal showsHorizontalScrollIndicator={false} style={s.setScroll} contentContainerStyle={[s.sets, s.setsInset]} onLayout={(e) => setWidth(e.nativeEvent.layout.width - S.s24 * 2)} keyboardShouldPersistTaps="handled">
      {width ? props.move.sets.map((_, i) => <SetCard key={i} {...props} set={i} wide={wide} narrow={narrow} />) : null}
    </ScrollView>
  );
}
function SetCard({ move, focus, set, valueOf, isLogged, onFocus, onChange, onUndo, wide, narrow }: SetRowProps & { set: number; wide: number; narrow: number }) {
  const { palette: c, calm, large, scale } = useLook(), here = set === focus, done = isLogged(set), value = valueOf(set), w = useSharedValue(here ? wide : narrow), paper = useSharedValue(done ? 1 : 0);
  useEffect(() => { w.value = withTiming(here ? wide : narrow, { duration: calm ? 0 : TIME.open, easing: motionEasing.sheet }); }, [here, wide, narrow, calm, w]);
  useEffect(() => { paper.value = withTiming(done ? 1 : 0, { duration: calm ? 0 : TIME.calm, easing: motionEasing.out }); }, [done, calm, paper]);
  const box = useAnimatedStyle(() => ({ width: w.value })), sheet = useAnimatedStyle(() => ({ opacity: paper.value }));
  const ink = done ? c.onPick : c.ink, soft = done ? c.onPickSoft : c.soft, key = done ? c.pickPressed : c.pressed, weighted = move.load === 'weight' || move.load === 'machine', tight = !large && wide < W.setRoomy * scale, unit = move.unit === 'reps' ? (value.reps === 1 ? 'rep' : 'reps') : move.unit;
  return (
    <Reanimated.View style={[s.set, { backgroundColor: c.raised }, box]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.pick }, sheet]} />
      {here ? (
        <View style={[s.setOpen, { width: wide }]} accessibilityLabel={`Set ${set + 1} of ${move.sets.length}`}>
          <View style={s.setHead} accessibilityLiveRegion="polite">
            {done ? <Icon name="check" size="inline" color={PAPER.mark} /> : null}
            <Label role="metaStrong" color={done ? PAPER.mark : ink} style={s.fill}>{done ? (large || (tight && scale > 1) ? 'Logged' : `Set ${set + 1} logged`) : `Set ${set + 1} of ${move.sets.length}`}</Label>
            {done ? <Pressable testID="sources-workout-undo" accessibilityRole="button" accessibilityLabel={`Undo set ${set + 1}`} onPress={() => onUndo(set)} style={({ pressed }) => [s.undo, tight && s.undoTight, { backgroundColor: pressed ? c.onPickSoft : c.pickPressed }]}><Icon name="undo-2" size="inline" color={ink} /><Label role="metaStrong" color={ink}>Undo</Label></Pressable> : null}
          </View>
          <View style={[s.setNumbers, tight && s.tight]}>
            <Key icon="minus" label={`One less in set ${set + 1}`} color={ink} ground={key} disabled={value.reps <= 1} onPress={() => onChange(set, { ...value, reps: value.reps - 1 })} testID="sources-workout-reps-less" />
            <View style={s.setFigure} accessible accessibilityLabel={`${value.reps} ${unit}`}><Label role="figure" color={ink} style={[s.tabular, tight && { fontSize: W.tightFigure * Math.min(scale, W.tightCap) }]}>{value.reps}</Label><Label role="meta" color={soft} style={s.unit}>{unit}</Label></View>
            <Key icon="plus" label={`One more in set ${set + 1}`} color={ink} ground={key} disabled={value.reps >= 60} onPress={() => onChange(set, { ...value, reps: value.reps + 1 })} testID="sources-workout-reps-more" />
          </View>
          <Marks count={value.reps} width={wide - S.s16 * 2} on={done} ring={done ? c.onPickSoft : c.ring} fill={PAPER.mark} />
          {weighted ? (
            <View style={s.setNumbers}>
              <Key icon="minus" label={`Less weight in set ${set + 1}`} color={ink} ground={key} disabled={value.load === null} onPress={() => onChange(set, { ...value, load: value.load === null || value.load <= 5 ? null : value.load - 5 })} testID="sources-workout-load-less" />
              <View style={s.fill}><Label role="strong" color={ink} style={s.center}>{loadText(move, value)}</Label>{value.load === null && !large && !tight && move.unit !== 'steps' ? <Label role="small" color={soft} style={s.center}>to begin with</Label> : null}</View>
              <Key icon="plus" label={`More weight in set ${set + 1}`} color={ink} ground={key} onPress={() => onChange(set, { ...value, load: (value.load ?? 0) + 5 })} testID="sources-workout-load-more" />
            </View>
          ) : <Label role="meta" color={soft} style={s.load}>{loadText(move, value)}</Label>}
        </View>
      ) : (
        <Pressable testID={`sources-workout-set-${set}`} accessibilityRole="button" accessibilityLabel={`Set ${set + 1}, ${value.reps} ${unit}, ${done ? 'logged' : 'not logged yet'}. Open`} onPress={() => onFocus(set)} style={[s.setShut, { width: narrow }]}>
          <Label role="small" color={soft} style={s.center}>{`Set ${set + 1}`}</Label><Label role="figureSmall" color={ink}>{value.reps}</Label>
          <View style={s.shutMark}>{done ? <Icon name="check" size="inline" color={PAPER.mark} /> : null}</View>
        </Pressable>
      )}
    </Reanimated.View>
  );
}
function Key({ icon, label, color, ground, disabled, onPress, testID }: { icon: 'minus' | 'plus'; label: string; color: string; ground: string; disabled?: boolean; onPress: () => void; testID: string }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.key, { backgroundColor: ground }, (pressed || disabled) && s.dimmed]}><Icon name={icon} size="standard" color={color} /></Pressable>;
}

/* ---------------- pause ---------------- */

export type Help = 'unwell' | 'swap' | 'coach';
export function PausePanel({ move, change, open, onOpen, onSwap, onSkip, onUndo, out }: { move: Move; /** Just left out, with Undo showing. */ out: boolean; change: string | null; open: Help | null; onOpen: (help: Help | null) => void; onSwap: (name: string) => void; onSkip: () => void; onUndo: () => void }) {
  const flip = (id: Help) => onOpen(open === id ? null : id);
  return (
    <Slide from="below" style={s.pause}>
      <View style={s.gap4}><Txt role="title" accessibilityRole="header">Paused</Txt><Txt tone="soft">Take the time you need. Your sets are kept.</Txt></View>
      <View style={s.gap8}>
        <Fold title="Not feeling well" open={open === 'unwell'} onPress={() => flip('unwell')} testID="sources-workout-unwell">
          <StopSigns />
          <Txt style={s.above}>If it is something smaller, sit down until it passes, or stop here for today. Do whichever feels right.</Txt>
        </Fold>
        <Fold title="This movement isn’t working for me" open={open === 'swap'} onPress={() => flip('swap')} testID="sources-workout-swap">
          {change ? <Slide from="below"><UndoLine text={change} onUndo={onUndo} testID="sources-workout-swap-undo" /></Slide> : null}
          {out ? null : <><Txt>{move.swaps.length ? `Instead of ${midName(move.name)}, you could do:` : 'No other version suits what you told us. You can leave it out today, and the rest of the plan still works.'}</Txt>
          <View style={s.chips}>{move.swaps.map((name) => <Pill key={name} title={name} onPress={() => onSwap(name)} testID={`sources-workout-swap-${name}`} />)}<Pill title="Leave it out today" onPress={onSkip} testID="sources-workout-skip" /></View></>}
        </Fold>
        <Fold title="Ask the coach" open={open === 'coach'} onPress={() => flip('coach')} testID="sources-workout-coach"><Coach move={move} /></Fold>
      </View>
    </Slide>
  );
}
/** Opens to the height of what is in it, and follows when that grows. */
function Unfold({ open, children }: { open: boolean; children: ReactNode }) {
  const { calm } = useLook(), [height, setHeight] = useState(0), [kept, setKept] = useState(open), p = useSharedValue(open ? 1 : 0), h = useSharedValue(0);
  useEffect(() => {
    if (open) setKept(true);
    p.value = withTiming(open ? 1 : 0, { duration: calm ? 0 : TIME.open, easing: motionEasing.out });
    if (open) return undefined;
    const timer = setTimeout(() => setKept(false), calm ? 0 : TIME.open);
    return () => clearTimeout(timer);
  }, [open, calm, p]);
  useEffect(() => { h.value = calm || h.value === 0 ? height : withTiming(height, { duration: TIME.open, easing: motionEasing.out }); }, [height, calm, h]);
  const style = useAnimatedStyle(() => ({ height: h.value * p.value, opacity: p.value }));
  if (!open && !kept) return null;
  return <Reanimated.View style={[s.clip, style]}><View style={s.natural} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>{children}</View></Reanimated.View>;
}
function Pill({ title, on = false, onPress, testID }: { title: string; on?: boolean; onPress: () => void; testID: string }) {
  const { palette: c } = useLook();
  return <Pressable testID={testID} accessibilityRole="button" aria-selected={on} accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [s.pill, { backgroundColor: on ? c.pick : pressed ? c.page : c.pressed }]}><Label role="strong" color={on ? c.onPick : c.ink} style={s.shrink}>{title}</Label></Pressable>;
}
function Fold({ title, open, onPress, testID, children }: { title: string; open: boolean; onPress: () => void; testID: string; children: ReactNode }) {
  const { palette: c } = useLook();
  return (
    <View style={[s.fold, { backgroundColor: c.raised }]}>
      <Pressable testID={testID} accessibilityRole="button" aria-expanded={open} accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [s.foldHead, pressed && { backgroundColor: c.pressed }]}><Txt role="heading" style={s.fill}>{title}</Txt><Icon name={open ? 'chevron-up' : 'chevron-down'} size="standard" color={c.soft} /></Pressable>
      <Unfold open={open}><View style={s.foldBody}>{children}</View></Unfold>
    </View>
  );
}

const OPENERS = ['How far should I go?', 'How hard should this feel?', 'Where should I feel it?'] as const;
/** Works on the device only, and says so. What it can offer is what the plan already says. */
function Coach({ move }: { move: Move }) {
  const { palette: c, scale } = useLook(), [text, setText] = useState(''), [sent, setSent] = useState<string | null>(null), k = Math.min(scale, W.inputCap);
  const known = sent === OPENERS[0] ? 'Use the fullest range that feels comfortable, before you think about more weight.' : sent === OPENERS[1] ? 'Finish each set feeling you could do one or two more.' : sent === OPENERS[2] ? `Mostly here: ${move.works.toLowerCase()}. If you feel it somewhere that hurts, stop and choose another movement.` : 'This preview cannot answer your own question. If something hurts or you feel unwell, stop and open “Not feeling well” above.';
  const own = sent !== null && !(OPENERS as readonly string[]).includes(sent);
  if (sent) {
    return (
      <Settle style={s.gap8}>
        <Txt role="metaStrong" tone="soft">You asked</Txt><Txt role="lead">{sent}</Txt>
        <Txt role="metaStrong" tone="soft" style={s.above}>{own ? 'What to do now' : 'Your plan already says'}</Txt><Txt>{known}</Txt>{own ? <StopSigns /> : null}
        {sent === OPENERS[0] ? <SourceLink id="alizadeh" /> : sent === OPENERS[1] ? <SourceLink id="refalo" testID="sources-coach-refalo" /> : null}
        <Txt role="meta" tone="soft" accessibilityLiveRegion="polite">This is a preview, so your question was not sent and no coach will see it.</Txt>
        <Button label="Ask something else" kind="soft" style={{ backgroundColor: c.pressed }} onPress={() => { setSent(null); setText(''); }} testID="sources-coach-again" />
      </Settle>
    );
  }
  return (
    <View style={s.gap12}>
      <View style={s.chips}>{OPENERS.map((x) => <Pill key={x} title={x} on={text === x} onPress={() => setText(x)} testID={`sources-coach-${OPENERS.indexOf(x)}`} />)}</View>
      <TextInput testID="sources-coach-text" accessibilityLabel="Your question for the coach" value={text} onChangeText={setText} multiline placeholder="Or ask in your own words" placeholderTextColor={c.soft}
        style={[s.input, { color: c.ink, borderColor: c.ring, backgroundColor: c.page, fontFamily: FONT_SET.text, fontSize: TYPE.body.size * k, lineHeight: TYPE.body.line * k }]} />
      <Button label="Send" icon="arrow-right" disabled={!text.trim()} onPress={() => setSent(text.trim())} testID="sources-coach-send" />
    </View>
  );
}

/* ---------------- the finish ---------------- */

type Placed = { x: number; y: number; dx: number; dy: number; late: number };
/** The work itself, one mark for every rep. The marks come in loose and settle, set by set, into the movement they belong to. */
export function WorkDrawing({ rows }: { rows: readonly WorkRow[] }) {
  const { palette: c, scale } = useLook(), [width, setWidth] = useState(0), t = useGrow(`${width > 0}`, PACE.finish);
  const most = Math.max(1, ...rows.flatMap((r) => r.sets.map((x) => x.reps))), pitch = Math.min(W.pitch * Math.min(scale, 1.3), width / most);
  const laid = useMemo(() => {
    let seen = 0;
    return rows.map((row, i) => {
      const marks: Placed[] = []; let x = 0, y = pitch * 0.75;
      row.sets.forEach((set) => {
        if (x > 0 && x + set.reps * pitch > width + 0.5) { x = 0; y += pitch * W.lineGap; }
        for (let n = 0; n < set.reps; n += 1) { const a = noise(seen) * Math.PI * 2, far = W.scatter * (0.4 + noise(seen + 500)); marks.push({ x: x + pitch * (n + 0.5), y, dx: Math.cos(a) * far, dy: Math.sin(a) * far, late: (i / rows.length) * 0.5 + (marks.length % 40) * 0.006 }); seen += 1; }
        x += (set.reps + W.setGap) * pitch;
      });
      return { row, marks, height: y + pitch * 0.75, total: row.sets.reduce((n, z) => n + z.reps, 0) };
    });
  }, [rows, pitch, width]);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={s.drawing}>
      {width ? laid.map(({ row, marks, height, total }, i) => {
        const linear = 1 - Math.cbrt(1 - t), at = (late: number) => { const p = between((linear - late) / 0.42); return 1 - (1 - p) ** 3; }, arrived = marks.filter((m) => at(m.late) > 0.9).length, unit = row.unit === 'reps' ? (total === 1 ? 'rep' : 'reps') : row.unit;
        return (
          <View key={`${row.name}-${i}`} accessible accessibilityLabel={`${row.name}: ${countOf(row.sets.length, 'set')}, ${total} ${unit} in all`}>
            <View style={s.drawHead}><Txt role="strong" style={s.fill}>{row.name}</Txt><Txt role="heading" tone="mark" style={s.tabular}>{t >= 1 ? total : arrived}</Txt><Txt role="meta" tone="soft">{unit}</Txt></View>
            <Svg width={width} height={height} style={s.loose}>
              <Path d={marks.map((m) => { const p = at(m.late); return p > 0 ? circle(m.x + m.dx * (1 - p), m.y + m.dy * (1 - p), pitch * W.drawMark * (0.3 + 0.7 * p)) : ''; }).join('')} fill={c.mark} />
            </Svg>
          </View>
        );
      }) : null}
    </View>
  );
}

/** Where the workout lands: this week, and the day itself. */
export function HistoryEntry({ rows, seconds, date, next }: { rows: readonly WorkRow[]; seconds: number; date: Date; next: string | null }) {
  const { palette: c, large } = useLook(), day = (date.getDay() + 6) % 7, t = useGrow('history', TIME.grow), sets = rows.reduce((n, r) => n + r.sets.length, 0);
  return (
    <View style={s.history} testID="sources-workout-history">
      <Txt role="title" accessibilityRole="header">Your history</Txt>
      <View style={s.week} accessible accessibilityLabel={`This week: one workout, on ${DAY_NAMES[day]}`}>{DAY_SHORT.map((d, i) => (
        <View key={d} style={s.weekDay}><View style={[s.weekBar, { backgroundColor: c.ghost }]}>{i === day ? <View style={[s.weekFill, { backgroundColor: c.mark, height: `${t * 100}%` }]} /> : null}</View><Txt role={i === day ? 'metaStrong' : 'meta'} tone={i === day ? 'ink' : 'soft'} numberOfLines={1}>{large ? d[0] : d}</Txt></View>
      ))}</View>
      <View style={[s.entry, { backgroundColor: c.pick }]}>
        <Label role="metaStrong" color={c.onPickSoft}>{`${DAY_NAMES[day]}, ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`}</Label>
        <Label role="heading" color={c.onPick}>Full body, first workout</Label>
        <Label role="meta" color={c.onPickSoft}>{`${countOf(sets, 'set')} in ${spokenClock(seconds)}`}</Label>
        <View style={s.entryRows}>{rows.map((r, i) => <View key={`${r.name}-${i}`}><Label role="strong" color={c.onPick}>{r.name}</Label><Label role="meta" color={c.onPickSoft}>{`${r.sets.map((x) => x.reps).join(', ')} ${r.unit} · ${[...new Set(r.sets.map((x) => loadText(r, x)))].join(' then ').toLowerCase()}`}</Label></View>)}</View>
      </View>
      <View style={s.gap4}>{next ? <><Txt role="metaStrong" tone="soft">Next</Txt><Txt role="heading">{next}</Txt></> : null}<Txt tone="soft">It starts from what you logged today. If the day does not suit, move it. A missed week is fine.</Txt></View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, clip: { overflow: 'hidden' }, center: { textAlign: 'center' }, tabular: { fontVariant: ['tabular-nums'] }, dimmed: { opacity: SIZE.dimmed }, gap4: { gap: S.s4 }, gap8: { gap: S.s8 }, gap12: { gap: S.s12 }, above: { marginTop: S.s12 }, loose: { overflow: 'visible' },
  trackScroll: { flexGrow: 0, minHeight: SIZE.target }, trackCell: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center' }, trackMark: { borderRadius: R.full, borderWidth: SIZE.stroke, alignItems: 'center', justifyContent: 'center' }, trackSteps: { flex: 1, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center' }, step: { width: W.step, height: W.step, borderRadius: R.full },
  setScroll: { flexGrow: 0, marginHorizontal: -S.s24 }, setsInset: { paddingHorizontal: S.s24 }, sets: { gap: S.s8 }, set: { borderRadius: R.block, overflow: 'hidden' }, setOpen: { paddingHorizontal: S.s16, paddingBottom: S.s14 }, setHead: { minHeight: W.setHeader + S.s8, flexDirection: 'row', alignItems: 'center', gap: S.s6 },
  undo: { minHeight: SIZE.target, borderRadius: R.full, paddingHorizontal: S.s16, marginRight: -S.s8, flexDirection: 'row', alignItems: 'center', gap: S.s6 }, undoTight: { paddingHorizontal: S.s10 }, setNumbers: { flexDirection: 'row', alignItems: 'center', gap: S.s8 }, tight: { gap: S.s4 }, setFigure: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: S.s6, flexWrap: 'wrap' }, unit: { flexShrink: 1 }, load: { marginTop: S.s2 },
  key: { width: SIZE.target, height: SIZE.target, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' }, setShut: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.s4, paddingVertical: S.s14 }, shutMark: { height: S.s20 },
  pause: { gap: S.s20 }, fold: { borderRadius: R.block, overflow: 'hidden' }, foldHead: { minHeight: SIZE.day, flexDirection: 'row', alignItems: 'center', gap: S.s12, paddingHorizontal: S.s20, paddingVertical: S.s12 }, foldBody: { paddingHorizontal: S.s20, paddingBottom: S.s20, gap: S.s12 }, natural: { position: 'absolute', left: 0, right: 0, top: 0 }, shrink: { flexShrink: 1 }, pill: { minHeight: SIZE.target, maxWidth: '100%', borderRadius: R.block, paddingHorizontal: S.s20, paddingVertical: S.s10, justifyContent: 'center' }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s8 },
  input: { minHeight: W.input, borderRadius: R.field, borderWidth: SIZE.stroke, padding: S.s14, textAlignVertical: 'top' },
  drawing: { gap: S.s14 }, drawHead: { flexDirection: 'row', alignItems: 'baseline', gap: S.s6, marginBottom: S.s2 },
  history: { gap: S.s20 }, week: { flexDirection: 'row', gap: S.s8 }, weekDay: { flex: 1, alignItems: 'center', gap: S.s6 }, weekBar: { alignSelf: 'stretch', height: W.historyBar, borderRadius: S.s12, overflow: 'hidden', justifyContent: 'flex-end' }, weekFill: { borderRadius: S.s12 },
  entry: { borderRadius: R.block, padding: S.s20, gap: S.s2 }, entryRows: { marginTop: S.s14, gap: S.s12 },
});
