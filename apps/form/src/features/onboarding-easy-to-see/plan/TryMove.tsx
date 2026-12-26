// One move, right now: the figure large, what to do beside it, an enormous count and one enormous button. Stopping is
// always one tap away, and never needs a reason.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { BigFigure } from '../figure/BigFigure';
import { CLIPS } from '../figure/solve';
import { Say, useLook } from '../look';
import { BigButton, Hop, Settle } from '../parts';
import { measure as M } from '../tokens';
import { Big, Note, TextButton, useSpot } from './bits';
import { plan as P, ready as R } from './plantokens';
import type { Tryable } from './tryable';

export const TRY_COUNT = 3;

export function TryMove({ move, other, onDone, onStop, onOther, onUrgent }: { move: Tryable; other: string | null; onDone: () => void; onStop: () => void; onOther: () => void; onUrgent: () => void }) {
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

  const tap = () => {
    if (count + 1 >= TRY_COUNT) { onDone(); return; }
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
          <BigButton label="When to get help now" onPress={onUrgent} testID="ets-try-urgent" />
          <BigButton label="Stop for today" glyph={null} quiet onPress={onStop} testID="ets-try-stop" />
        </>}
        <TextButton label="Go back to the move" onPress={() => setHelp(null)} testID="ets-try-back" />
      </View>
    );
  }

  const size = Math.min(look.width * R.stage, look.height * R.stageTall);
  const beside = look.width - M.gutter * 2 - size;
  const number = Math.min(R.countMax, beside / R.countWide, size * P.disc);
  const button = look.small ? R.doneSmall : Math.max(R.done, look.px('strong') * 5.4);
  return (
    <View style={s.page} testID="ets-try">
      <Big header>{move.name}</Big>
      <View style={s.stage}>
        <Hop on={count} lift={10}>
          <Stage size={size}>{still ? <BigFigure clip={move.clip} bare={move.bare} size={size} pose={count % 2 ? 'start' : 'tell'} /> : <BigFigure clip={move.clip} bare={move.bare} size={size} progress={phase} />}</Stage>
        </Hop>
        <View style={[s.count, { width: beside }]} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${count} of ${TRY_COUNT} done`} testID="ets-try-count">
          <Settle key={count} from={count ? 1.7 : 1}><Say role="number" align="center" style={{ fontSize: number, lineHeight: number * R.countLead }}>{String(count)}</Say></Settle>
          <Say role="strong" align="center">{`of ${TRY_COUNT}`}</Say>
        </View>
      </View>
      <View style={s.cues}>
        {(look.roomy || look.small ? [move.cues[count % 2]] : move.cues).map((cue) => <Say key={cue} role="strong" align="center">{cue}</Say>)}
      </View>
      <View style={s.press}>
        {ring && !still ? <Ripple key={ring} size={button} color={c.action} /> : null}
        <Pressable testID="ets-try-one" accessibilityRole="button" accessibilityLabel="Done one" onPress={tap}
          style={({ pressed }) => [s.done, { width: button, height: button, borderRadius: button, backgroundColor: c.action, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.93 : 1 }] }]}>
          <Say role="strong" align="center" color={c.onAction} style={{ fontSize: look.px('strong') * R.doneWords, lineHeight: look.px('strong') * R.doneWords * 1.1 }}>{count + 1 === TRY_COUNT ? 'Done the last one' : 'Done one'}</Say>
        </Pressable>
      </View>
      <TextButton label="Not feeling it? That’s fine" onPress={() => setHelp('ask')} testID="ets-try-help-open" />
    </View>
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
  page: { gap: M.tight + 4 },
  help: { gap: M.gap },
  stage: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  count: { alignItems: 'center' },
  cues: { gap: M.tight / 2 },
  press: { alignItems: 'center', justifyContent: 'center', paddingVertical: M.tight },
  done: { alignItems: 'center', justifyContent: 'center', padding: M.gap },
});
