import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../../features/shared/icons';
import { displayLoad, formatNumber, kgFromDisplay, loadStep } from '../../features/training/model';
import type { Profile } from '../contract';
import { Button, laneFor, p, Round, Txt, useLarge, useTextScale } from './kit';
import { moveWords, plural, setWords, weightWord, type PaceMove, type Target } from './model';
import { Counter, run, Tap, useStill } from './motion';
import { e } from './edit.tokens';
import { Mark, MoveFacts, Pose } from './planMove';
import { Unroll } from './planUnroll';

type Unit = Profile['unit'];

/** A row that has just changed places glides over from where it was. */
export function Mover({ beat, by, children }: { beat: number; by: number; children: ReactNode }) {
  const still = useStill();
  const off = useSharedValue(0);
  const seen = useRef(beat);
  useEffect(() => {
    if (seen.current === beat) return;
    seen.current = beat;
    if (still || !by) return;
    off.value = by;
    off.value = withTiming(0, run(320));
  }, [beat, by, off, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: off.value }] }));
  return <Animated.View style={motion}>{children}</Animated.View>;
}

/** One press changes the number by one step. Holding it down keeps going. */
function Step({ icon, label, onStep, disabled, testID }: { icon: IconName; label: string; onStep(): void; disabled: boolean; testID: string }) {
  const latest = useRef(onStep);
  latest.current = onStep;
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => clearInterval(timer.current);
  useEffect(() => stop, []);
  useEffect(() => { if (disabled) stop(); }, [disabled]);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} testID={testID}
      onPress={onStep} delayLongPress={e.dial.hold} onLongPress={() => { stop(); timer.current = setInterval(() => latest.current(), e.dial.repeat); }} onPressOut={stop}
      style={({ pressed }) => [s.step, pressed && s.pressed, disabled && s.off]}>
      <Icon name={icon} size={p.size.iconS + 2} color={p.theme.ink} />
    </Pressable>
  );
}

/** Less and more, with the number turning over between them. */
function Dial({ label, value, unit, down, up, atLeast, atMost, testID }: {
  label: string; value: string; unit: string; down(): void; up(): void; atLeast: boolean; atMost: boolean; testID: string;
}) {
  return (
    <View style={s.dial}>
      <Step icon="minus" label={`Less, ${label.toLowerCase()}`} onStep={down} disabled={atLeast} testID={`${testID}-less`} />
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${value} ${unit}`} style={s.value}>
        {/* Another set has its own number, so it does not turn over from the last one. */}
        <Counter key={label} value={value} size={e.dial.number} align="center" />
        <Txt role="small" center color={p.theme.muted}>{unit}</Txt>
      </View>
      <Step icon="plus" label={`More, ${label.toLowerCase()}`} onStep={up} disabled={atMost} testID={`${testID}-more`} />
    </View>
  );
}

/** One set to choose. The chosen one is white, with a line in the exercise's colour, and the controls under it are its own. */
function SetChoice({ set, index, line, unit, weighted, chosen, choose }: {
  set: Target; index: number; line: string; unit: Unit; /** Whether any set of the exercise uses a weight. */ weighted: boolean; chosen: boolean; choose(): void;
}) {
  const scale = Math.max(1, useTextScale());
  const large = useLarge();
  const still = useStill();
  const on = useSharedValue(chosen ? 1 : 0);
  useEffect(() => { on.value = still ? Number(chosen) : withTiming(Number(chosen), run(200)); }, [chosen, on, still]);
  const under = useAnimatedStyle(() => ({ transform: [{ scaleX: on.value }], opacity: on.value > 0.02 ? 1 : 0 }));
  return (
    <Tap role="radio" label={`Set ${index + 1}. ${setWords(set, unit)}`} state={{ checked: chosen }} feel="selection" onPress={choose} testID={`edit-set-${index + 1}`}
      style={[s.set, { minWidth: (large ? e.set.wideLarge : e.set.wide) * scale }, chosen && s.setOn]}>
      <Txt role="small" color={p.theme.muted}>{`Set ${index + 1}`}</Txt>
      <Txt role="strong">{plural(set.reps, 'rep')}</Txt>
      {weighted && <Txt role="small" color={p.theme.muted}>{weightWord(set.kg, unit)}</Txt>}
      <Animated.View style={[s.under, { backgroundColor: line }, under]} />
    </Tap>
  );
}

/** The sets run on past this edge: they fade into the surface under them. */
function Edge({ side }: { side: 'left' | 'right' }) {
  const id = `edge${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View pointerEvents="none" style={[s.edge, side === 'left' ? s.edgeLeft : s.edgeRight]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs><LinearGradient id={id} x1={side === 'left' ? 0 : 1} y1="0" x2={side === 'left' ? 1 : 0} y2="0">
          <Stop offset={0.15} stopColor={e.set.fade} stopOpacity={1} />
          <Stop offset={1} stopColor={e.set.fade} stopOpacity={0} />
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** The sets side by side. The chosen one is always whole on screen, with a little of its neighbours. */
function Strip({ at, children }: { at: number; children: ReactNode[] }) {
  const still = useStill();
  const scroll = useRef<ScrollView>(null);
  const places = useRef<Record<number, { x: number; width: number }>>({});
  const view = useRef({ x: 0, width: 0, all: 0 });
  const [more, setMore] = useState({ left: false, right: false });
  const look = () => {
    const { x, width, all } = view.current;
    const left = x > 2; const right = x + width < all - 2;
    setMore(old => old.left === left && old.right === right ? old : { left, right });
  };
  const reveal = useCallback(() => {
    const place = places.current[at]; const { x, width } = view.current;
    if (!place || !width) return;
    const to = Math.max(0, place.x - e.set.peek < x ? place.x - e.set.peek : Math.max(x, place.x + place.width + e.set.peek - width));
    if (Math.abs(to - x) > 1) scroll.current?.scrollTo({ x: to, animated: !still });
  }, [at, still]);
  useEffect(reveal, [reveal]);
  return (
    <View style={s.strip}>
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.stripRow} scrollEventThrottle={16}
        accessibilityRole="radiogroup" accessibilityLabel="Which set to change"
        onLayout={event => { view.current.width = event.nativeEvent.layout.width; look(); reveal(); }}
        onContentSizeChange={all => { view.current.all = all; look(); reveal(); }}
        onScroll={event => { view.current.x = event.nativeEvent.contentOffset.x; look(); }}>
        {children.map((child, i) => (
          <View key={i} style={s.slot} onLayout={({ nativeEvent: { layout } }) => { places.current[i] = { x: layout.x, width: layout.width }; if (i === at) reveal(); }}>{child}</View>
        ))}
      </ScrollView>
      {more.left && <Edge side="left" />}
      {more.right && <Edge side="right" />}
    </View>
  );
}

/** One exercise, and under it everything that can be changed about it. */
export function EditRow({ move, index, last, only, unit, open, toggle, chosen, choose, change, everySet, addSet, dropSet, shift, swap, remove, note, setNote }: {
  move: PaceMove; index: number; last: boolean; only: boolean; unit: Unit; open: boolean; toggle(): void;
  chosen: number; choose(index: number): void; change(change: Partial<Target>): void; everySet(): void;
  addSet(): void; dropSet(): void; shift(by: -1 | 1): void; swap(): void; remove(): void;
  /** What changed about the exercise, and about its sets, each with Undo. */ note?: ReactNode; setNote?: ReactNode;
}) {
  const large = useLarge();
  const still = useStill();
  const count = move.targets.length;
  const at = Math.min(chosen, count - 1);
  const set = move.targets[at];
  const shown = displayLoad(set.kg, unit);
  const step = loadStep(unit);
  const line = laneFor(move).fill;
  const alike = move.targets.every(target => target.reps === set.reps && target.kg === set.kg);
  const weighted = move.targets.some(target => target.kg > 0);
  const sets = move.targets.map((target, i) => (
    <SetChoice key={i} set={target} index={i} line={line} unit={unit} weighted={weighted} chosen={i === at} choose={() => choose(i)} />
  ));
  const turned = useSharedValue(open ? 1 : 0);
  useEffect(() => { turned.value = still ? Number(open) : withTiming(Number(open), run(260)); }, [open, still, turned]);
  const surface = useAnimatedStyle(() => ({ opacity: turned.value }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.value * 180}deg` }] }));
  return (
    <View>
      <Animated.View pointerEvents="none" style={[s.surface, surface]} />
      <Tap testID={`edit-move-${move.id}`} label={`${move.name}. ${moveWords(move, unit)}`} hint={open ? 'Closes it' : 'Opens it to change'}
        state={{ expanded: open }} feel="selection" give={0.985} onPress={toggle} style={s.row}>
        <Pose move={move} size={e.row.thumb} />
        <View style={s.words}>
          <View style={s.name}><Txt role="lead">{move.name}</Txt><Mark move={move} /></View>
          <MoveFacts move={move} unit={unit} />
        </View>
        <Animated.View style={turn}><Icon name="chevron-down" size={p.size.iconS + 2} color={p.theme.muted} /></Animated.View>
      </Tap>
      {note}
      <Unroll open={open}>
        <View style={s.panel}>
          <View style={[s.sets, large && s.wrap]}>
            {large
              // Larger words need the room, so the sets go on to a second line and none is cut.
              ? <View accessibilityRole="radiogroup" accessibilityLabel="Which set to change" style={s.grid}>{sets}</View>
              : <Strip at={at}>{sets}</Strip>}
            {large ? <Button kind="plain" compact icon="plus" label="Add a set" onPress={addSet} disabled={count >= 6} testID="edit-set-more" style={s.tool} />
              : <Round icon="plus" label="Add a set" fill={p.color.clear} ink={p.theme.accent} onPress={addSet} disabled={count >= 6} testID="edit-set-more" />}
          </View>
          {setNote}
          <View style={[s.dials, large && s.stack]}>
            <Dial label={`Reps in set ${at + 1}`} value={String(set.reps)} unit={set.reps === 1 ? 'rep' : 'reps'} testID="edit-reps"
              down={() => change({ reps: set.reps - 1 })} up={() => change({ reps: set.reps + 1 })} atLeast={set.reps <= 1} atMost={set.reps >= 50} />
            {move.weighted ? (
              <Dial label={`Weight in set ${at + 1}`} value={formatNumber(shown)} unit={unit} testID="edit-weight"
                down={() => change({ kg: kgFromDisplay(Math.max(0, shown - step), unit) })} up={() => change({ kg: kgFromDisplay(shown + step, unit) })}
                atLeast={shown <= 0} atMost={set.kg >= 500} />
            ) : <View style={s.free}><Txt role="detail" color={p.theme.muted} center>No weight, just your own body</Txt></View>}
          </View>
          <View style={s.tools}>
            {!alike && <Button kind="plain" compact label={`Make every set like set ${at + 1}`} text="Same for every set" onPress={everySet} testID="edit-same" style={s.tool} />}
            {count > 1 && <Button kind="plain" compact label={`Remove set ${at + 1}`} onPress={dropSet} testID="edit-set-less" style={s.tool} />}
          </View>
          <View style={s.whole}>
            <Round icon="chevron-up" label={`Move ${move.name} earlier`} fill={p.color.chalk} onPress={() => shift(-1)} disabled={index === 0} testID="edit-up" />
            <Round icon="chevron-down" label={`Move ${move.name} later`} fill={p.color.chalk} onPress={() => shift(1)} disabled={last} testID="edit-down" />
            <Button kind="soft" compact label={`Swap ${move.name}`} text="Swap" onPress={swap} testID="edit-swap" style={s.button} />
            <Button kind="soft" compact label={`Remove ${move.name}`} text="Remove" onPress={remove} disabled={only} testID="edit-remove" style={s.button} />
          </View>
        </View>
      </Unroll>
    </View>
  );
}

const s = StyleSheet.create({
  surface: { position: 'absolute', top: 0, bottom: 0, left: -p.space.m, right: -p.space.m, borderRadius: p.radius.xl, backgroundColor: p.theme.card },
  row: { minHeight: e.row.high, flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingVertical: p.space.s },
  words: { flex: 1 },
  name: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  panel: { paddingBottom: p.space.m, gap: p.space.m },
  sets: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs },
  strip: { flex: 1 },
  stripRow: { flexGrow: 1, alignItems: 'stretch' },
  slot: { flexGrow: 1, maxWidth: e.set.most },
  wrap: { flexDirection: 'column', alignItems: 'stretch' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.xs },
  edge: { position: 'absolute', top: 0, bottom: 0, width: e.set.peek },
  edgeLeft: { left: 0 },
  edgeRight: { right: 0 },
  set: { flexGrow: 1, borderRadius: e.set.corner, paddingHorizontal: e.set.pad, paddingVertical: p.space.s, overflow: 'hidden' },
  setOn: { backgroundColor: p.color.chalk },
  under: { position: 'absolute', left: e.set.pad, right: e.set.pad, bottom: 0, height: e.set.under, borderTopLeftRadius: e.set.under, borderTopRightRadius: e.set.under, transformOrigin: 'left' },
  dials: { flexDirection: 'row', alignItems: 'center', gap: p.space.l },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  dial: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { flex: 1, alignItems: 'center' },
  step: { width: p.size.touch, height: p.size.touch, borderRadius: p.size.touch / 2, backgroundColor: p.color.chalk, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: p.theme.line },
  off: { opacity: p.alpha.rest },
  free: { flex: 1, minHeight: p.size.touch, alignItems: 'center', justifyContent: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: p.space.m, paddingHorizontal: p.space.xs },
  tool: { paddingHorizontal: 0 },
  whole: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s, paddingTop: p.space.xs },
  button: { flexGrow: 1, backgroundColor: p.color.chalk, paddingHorizontal: p.space.m },
});
