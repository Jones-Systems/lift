// One move, right now: what to do, the figure almost as wide as the page, and a table with one enormous button and the
// count beside it, inside a ring that fills with each repetition. Stopping is always one tap away.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { BigFigure } from '../figure/BigFigure';
import { CLIPS } from '../figure/solve';
import { Say, useLook } from '../look';
import { BigButton, Hop, Settle } from '../parts';
import { measure as M } from '../tokens';
import { Big, Note, Show, TextButton, useSpot } from './bits';
import { plan as P, ready as R } from './plantokens';
import { Table } from './Table';
import type { PlanMove } from '../model';

export const TRY_COUNT = 3;

export function TryMove({ move, other, onDone, onStop, onOther, onUrgent }: { move: PlanMove; other: string | null; onDone: () => void; onStop: () => void; onOther: () => void; onUrgent: () => void }) {
  const look = useLook();
  const { c, still } = look;
  const [count, setCount] = useState(0);
  const [help, setHelp] = useState<null | 'ask' | 'unwell'>(null);
  const [ring, setRing] = useState(0);
  const phase = useSharedValue(0);
  const ms = CLIPS[move.clip].ms;

  // The figure keeps showing the move. A tap finishes the repetition it is on and starts a fresh one.
  useEffect(() => {
    if (still) { cancelAnimation(phase); return undefined; }
    const loop = withRepeat(withSequence(withTiming(0, { duration: 0, reduceMotion: ReduceMotion.Never }), withTiming(1, { duration: ms, easing: Easing.linear, reduceMotion: ReduceMotion.Never })), -1, false);
    phase.value = count === 0 ? loop : withSequence(withTiming(1, { duration: 260, reduceMotion: ReduceMotion.Never }), loop);
    return () => cancelAnimation(phase);
  }, [count, ms, phase, still]);

  // The last count is seen before the celebration opens; another tap goes straight on.
  useEffect(() => {
    if (count < TRY_COUNT) return undefined;
    const wait = setTimeout(onDone, R.landMs);
    return () => clearTimeout(wait);
  }, [count, onDone]);

  const tap = () => {
    if (count >= TRY_COUNT) { onDone(); return; }
    setCount(count + 1); setRing(ring + 1);
  };

  if (help) {
    return (
      <View style={s.help} testID="ets-try-help">
        <Big header>{help === 'ask' ? 'That’s fine. What would help?' : 'Stop here and rest.'}</Big>
        {help === 'ask' ? <>
          <BigButton label={other ? 'This isn’t working for me' : 'Try it smaller and slower'} glyph={other ? 'swap' : null} quiet onPress={() => { setHelp(null); setCount(0); onOther(); }} testID="ets-try-other" />
          {other ? <Say role="body" align="center">{`We’ll show you ${other.toLowerCase()} instead.`}</Say> : null}
          <BigButton label="I don’t feel well" glyph={null} quiet onPress={() => setHelp('unwell')} testID="ets-try-unwell" />
          <BigButton label="Stop here" glyph={null} onPress={onStop} testID="ets-try-stop" />
        </> : <>
          <Say role="lead">Sit down if you can, and don’t carry on today. Your plan will wait for you.</Say>
          <Note><Say role="strong" color={c.onCare}>Some signs need help straight away. Please check the list.</Say></Note>
          <BigButton label="When to get urgent care" onPress={onUrgent} testID="ets-try-urgent" />
          <BigButton label="Stop for today" glyph={null} quiet onPress={onStop} testID="ets-try-stop" />
        </>}
        <TextButton label="Go back to the move" onPress={() => setHelp(null)} testID="ets-try-back" />
      </View>
    );
  }

  const size = Math.min(look.width * R.stage, look.height * (look.small ? R.stageSmall : look.roomy ? R.stageShort : R.stageTall));
  const number = look.px('number') * (look.small ? R.countSmall : R.count);
  const button = look.small ? Math.max(R.doneSmall, look.px('strong') * 4.6) : Math.max(R.done, look.px('strong') * 5.2);
  const label = count >= TRY_COUNT ? 'That’s three' : count + 1 === TRY_COUNT ? 'Done the last one' : 'Done one';
  return (
    <View style={s.page} testID="ets-try">
      <View style={s.cues}>
        <Big header>{move.name}</Big>
        {(look.roomy || look.small ? [move.cues[count % 2]] : move.cues).map((cue) => <Say key={cue} role="strong">{cue}</Say>)}
      </View>
      <View style={[s.stage, look.small && s.stageSmall]}>
        {still ? <Show clip={move.clip} tool={move.tool} tone="cream" size={look.width * P.stillPair / P.showPair} />
          : <Hop on={count} lift={10}><Stage size={size}><BigFigure clip={move.clip} tool={move.tool} size={size} progress={phase} /></Stage></Hop>}
      </View>
      <Table>
        <View style={s.row}>
          <View style={[s.count, { minWidth: button, minHeight: button }]} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${count} of ${TRY_COUNT} done`} testID="ets-try-count">
            <Tally count={count} size={button} />
            <Settle key={count} from={count ? 1.12 : 1}><Say role="number" align="center" style={{ fontSize: number, lineHeight: number * R.countLead }}>{String(count)}</Say></Settle>
            <Say role="strong" align="center">{`of ${TRY_COUNT}`}</Say>
          </View>
          <View style={s.press}>
            {ring && !still ? <Ripple key={ring} size={button} color={c.action} /> : null}
            <Pressable testID="ets-try-one" accessibilityRole="button" accessibilityLabel={label} onPress={tap}
              style={({ pressed }) => [s.done, { width: button, height: button, borderRadius: button, backgroundColor: c.action, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.93 : 1 }] }]}>
              <Say role="strong" align="center" color={c.onAction} style={{ fontSize: look.px('strong') * R.doneWords, lineHeight: look.px('strong') * R.doneWords * 1.1 }}>{label}</Say>
            </Pressable>
          </View>
        </View>
        <TextButton label="Not feeling it?" onPress={() => setHelp('ask')} testID="ets-try-help-open" />
      </Table>
    </View>
  );
}

/** The ring round the count: one stretch of it for each repetition. */
function Tally({ count, size }: { count: number; size: number }) {
  const { c } = useLook();
  const middle = size / 2, r = middle - R.countRing;
  const at = (turn: number) => `${middle + r * Math.sin(turn)} ${middle - r * Math.cos(turn)}`;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={s.under}>
      {Array.from({ length: TRY_COUNT }, (_, i) => {
        const from = (i / TRY_COUNT) * Math.PI * 2 + R.countGap, to = ((i + 1) / TRY_COUNT) * Math.PI * 2 - R.countGap;
        const d = `M${at(from)}A${r} ${r} 0 0 1 ${at(to)}`;
        return (
          <G key={i} fill="none" strokeLinecap="round">
            <Path d={d} stroke={i < count ? c.action : c.ink} strokeOpacity={i < count ? 1 : R.markShade} strokeWidth={R.countRing} />
          </G>
        );
      })}
    </Svg>
  );
}

function Stage({ size, children }: { size: number; children: React.ReactNode }) {
  const { light, c } = useLook();
  const spot = useSpot();
  const side = size * P.disc;
  return (
    <View>
      <View style={[s.under, { width: side, height: side, borderRadius: side, left: (size - side) * P.half, top: (size - side) * P.half, backgroundColor: light === 'sunny' ? c.page.cream : spot('sun') }]} />
      {children}
    </View>
  );
}

/** A ring of the button's colour opens outward with each count, the way the pages do. */
function Ripple({ size, color }: { size: number; color: string }) {
  const grow = useSharedValue(1);
  useEffect(() => { grow.value = withTiming(R.ringTo, { duration: R.ringMs, easing: Easing.out(Easing.cubic) }); }, [grow]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: grow.value }], borderWidth: (R.ring * (R.ringTo - grow.value)) / (R.ringTo - 1) }));
  return <Reanimated.View pointerEvents="none" style={[s.under, { width: size, height: size, borderRadius: size, borderColor: color }, motion]} />;
}

const s = StyleSheet.create({
  under: { position: 'absolute' },
  page: { flexGrow: 1, gap: M.tight + 4 },
  help: { gap: M.gap },
  stage: { alignItems: 'center', marginBottom: M.wide },
  stageSmall: { marginBottom: M.tight },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', gap: M.gutter, paddingTop: M.tight },
  count: { alignItems: 'center', justifyContent: 'center' },
  cues: { gap: M.tight / 2 },
  press: { alignItems: 'center', justifyContent: 'center' },
  done: { alignItems: 'center', justifyContent: 'center', padding: M.gap },
});
