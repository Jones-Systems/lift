// The guided minute. The cue is the biggest thing on the screen, the person and the stripe move at the pace to
// follow, and three ways out are always there: easier, pause, and "that's enough".
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { cancelAnimation, ReduceMotion, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UrgentHelp } from '../help';
import { beatAt, MINUTE_REPS, MINUTE_SECONDS, minuteScript, repsAt } from '../model';
import type { ScreenProps } from '../page';
import { Person } from '../person';
import { edge, round, size, sp, state, stripe, white } from '../tokens';
import { Button, softEase, Txt, useSheet, useUi } from '../ui';

export function MinuteScreen({ answers, set, next, go, drive, setReps }: ScreenProps) {
  const ui = useUi();
  const sheet = useSheet();
  const insets = useSafeAreaInsets();
  const [seconds, setSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const spent = useRef(0);
  const script = useMemo(() => minuteScript(answers.move), [answers.move]);
  const beat = beatAt(script, seconds);
  const reps = repsAt(seconds);

  useEffect(() => {
    if (paused) return undefined;
    let last = Date.now();
    const timer = setInterval(() => { const now = Date.now(); spent.current = Math.min(MINUTE_SECONDS, spent.current + (now - last) / 1000); last = now; setSeconds(spent.current); }, 200);
    return () => clearInterval(timer);
  }, [paused]);
  useEffect(() => { setReps(reps); }, [reps, setReps]);
  useEffect(() => {
    if (paused) { cancelAnimation(drive); return; }
    const target = beat.up ? 1 : 0;
    drive.value = ui.reduce ? target : withTiming(target, { duration: beat.travel * 1000, easing: softEase, reduceMotion: ReduceMotion.Never });
  }, [beat, paused, drive, ui.reduce]);
  const finish = useCallback(() => {
    const s = spent.current;
    next({ minute: s >= MINUTE_SECONDS - 9 ? 'done' : 'some', reps: repsAt(s), seconds: Math.round(s) });
  }, [next]);
  useEffect(() => { if (seconds >= MINUTE_SECONDS) finish(); }, [seconds, finish]);

  const figure = Math.min(ui.width * 0.92, (ui.height - (ui.short ? 300 : 400)) * 0.9);
  const easier = answers.move === 'reach';
  return (
    <View style={s.fill}>
      <View style={s.top}>
        <View style={s.fill} accessibilityLiveRegion="polite">
          <Txt role="hero" accessibilityRole="header" testID="on4-cue">{paused ? 'Taking a break' : beat.cue}</Txt>
          <Txt role="lead">{paused ? 'Breathe. We’ll wait as long as you like.' : beat.detail}</Txt>
        </View>
        <Clock seconds={seconds} />
      </View>
      <View style={s.stage}><Person move={answers.move} size={figure} t={drive} reduce={ui.reduce} /></View>
      <View style={[s.foot, { paddingBottom: insets.bottom + sp.s12 }]}>
        <View style={s.reps} accessible accessibilityLabel={`${reps} of ${MINUTE_REPS} done`}>
          {Array.from({ length: MINUTE_REPS }, (_, i) => <View key={i} style={[s.rep, { borderColor: ui.ink, backgroundColor: i < reps ? ui.ink : i === beat.rep - 1 ? white : state.clear }]}><Txt role="strong" tone={i < reps ? 'white' : 'ink'}>{String(i + 1)}</Txt></View>)}
        </View>
        {paused ? (
          <View style={s.help}>
            <Button label="Carry on" icon="play" onPress={() => setPaused(false)} testID="on4-resume" />
            <View style={s.row}>
              <Button kind="soft" label="I don’t feel well" style={s.grow} onPress={() => sheet({ title: 'Get help now', body: <UrgentHelp /> })} testID="on4-unwell" />
              <Button kind="soft" label="Not for me" style={s.grow} onPress={finish} testID="on4-not-for-me" />
            </View>
          </View>
        ) : (
          <View style={s.help}>
            <View style={s.row}>
              <Button kind="soft" label={easier ? 'Try standing' : 'Make it easier'} style={s.grow} onPress={() => set({ move: easier ? 'stand' : 'reach' })} testID="on4-make-easier" />
              <Button label="Pause" icon="pause" onPress={() => setPaused(true)} testID="on4-pause" />
            </View>
            <Button kind="quiet" label="That’s enough for me" onPress={finish} testID="on4-enough" />
          </View>
        )}
      </View>
    </View>
  );
}

function Clock({ seconds }: { seconds: number }) {
  const ui = useUi();
  const left = Math.max(0, Math.ceil(MINUTE_SECONDS - seconds));
  const r = 32, around = 2 * Math.PI * r;
  return (
    <View style={s.clock} accessible accessibilityLabel={`${left} seconds left`}>
      <Svg width={size.s76} height={size.s76} style={StyleSheet.absoluteFill}>
        <Circle cx={38} cy={38} r={r} stroke={white} strokeWidth={8} fill={state.veil} />
        <Circle cx={38} cy={38} r={r} stroke={stripe.tomato} strokeWidth={8} fill="none" strokeLinecap="round" strokeDasharray={[around, around]} strokeDashoffset={around * (1 - seconds / MINUTE_SECONDS)} transform="rotate(-90 38 38)" />
      </Svg>
      <Txt role="heading" testID="on4-clock">{String(left)}</Txt>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { paddingHorizontal: size.gutter, flexDirection: 'row', alignItems: 'flex-start', gap: sp.s8 },
  clock: { width: size.s76, height: size.s76, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  foot: { paddingHorizontal: size.gutter, gap: sp.s10 },
  reps: { flexDirection: 'row', justifyContent: 'center', gap: sp.s10 },
  rep: { width: sp.s40, height: sp.s40, borderRadius: round.pill, borderWidth: edge.thin, alignItems: 'center', justifyContent: 'center' },
  help: { gap: sp.s4 },
  row: { flexDirection: 'row', gap: sp.s8, flexWrap: 'wrap' },
  grow: { flexGrow: 1 },
});
