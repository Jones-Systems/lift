// A tea break. The clock holds still, the flowers so far wait in their vase, and help is one press away.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { clock, doneCount, elapsedSeconds, exerciseOf, plural, sessionWorkout, type Session } from '../t3t4-core/model';
import { Bouquet } from './flowers';
import { Button, Icon, Lay, Paper, Press, Txt, type IconName } from './kit';
import { Page, useSheet } from './stage';
import { c, size, sp } from './tokens';
import { useBigText } from './WorkoutPaper';
import { SwapFor } from './WorkoutSheets';

export function PauseView({ session, onFinish }: { session: Session; onFinish: () => void }) {
  const { state, act, go } = useDemo();
  const { width, compact } = useRoom();
  const big = useBigText();
  const { open } = useSheet();
  const workout = sessionWorkout(state);
  const done = doneCount(session);
  const exercise = exerciseOf(workout.items[session.item].exerciseId);
  const ask = (text: string) => { act({ type: 'ask', text, from: 'workout' }); go('coach'); };
  const art = compact ? 118 : big ? 140 : 200;
  const slips: { label: string; icon: IconName; color: string; onPress: () => void }[] = [
    { label: 'I’m not feeling well', icon: 'heart', color: c.blush, onPress: () => ask('I’m not feeling well') },
    { label: 'This isn’t working for me', icon: 'repeat', color: c.bluePale, onPress: () => ask('This isn’t working for me') },
    { label: 'Ask the coach', icon: 'message-circle', color: c.mint, onPress: () => ask(`I have a question about the ${exercise.name.toLowerCase()}`) },
  ];
  return (
    <Page id="workout-paused" footer={<Button label="Keep going" icon={big ? undefined : 'play'} testID="t3-resume" onPress={() => act({ type: 'resume', now: Date.now() })} />}>
      <View style={[s.body, big && s.bodyBig]}>
        <View style={[s.table, { height: art }]}>
          <View style={s.vase}><Bouquet items={workout.items} session={session} width={width * 0.5} height={art} /></View>
          <View style={s.cup}><Cup dim={art * 0.68} /></View>
        </View>
        <View>
          <Txt role={compact ? 'title' : 'hero'} accessibilityRole="header">Take your time.</Txt>
          <Txt>Holding at {clock(elapsedSeconds(session, session.pausedAt ?? 0))}{done ? `. Your ${plural(done, 'set')} ${done === 1 ? 'is' : 'are'} kept.` : '.'}</Txt>
        </View>
        <View style={s.slips}>
          {slips.map((slip, i) => (
            <Lay key={slip.label} order={i} turn={2} from={sp[16]} style={{ marginLeft: i * sp[12], marginRight: (slips.length - 1 - i) * sp[12] }}>
              <Press label={slip.label} onPress={slip.onPress}>
                <Paper color={slip.color} seed={i + 44} r={22} wander={3} style={s.slip}><Icon name={slip.icon} size={22} color={c.ink} /><Txt role="strong" style={s.fill}>{slip.label}</Txt><Icon name="chevron-right" size={20} color={c.soft} /></Paper>
              </Press>
            </Lay>
          ))}
        </View>
        <View style={s.ends}>
          <Button small tone="quiet" label="Swap this exercise" onPress={() => open('Something else?', <SwapFor workoutId={workout.id} index={session.item} onSwapped={() => act({ type: 'resume', now: Date.now() })} />)} />
          <Button small tone="quiet" label="Finish here" onPress={onFinish} />
        </View>
      </View>
    </Page>
  );
}

/** A painted cup with two curls of steam that drift while you do. */
function Cup({ dim }: { dim: number }) {
  return (
    <View aria-hidden style={{ width: dim, height: dim }}>
      <Steam dim={dim} left={0.3} wait={0} /><Steam dim={dim} left={0.47} wait={1300} />
      <Svg width={dim} height={dim} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Path d="M6 90 C24 84 72 83 92 89 C88 97 62 99 44 98 C26 99 10 97 6 90 Z" fill={c.scrap} />
        <Path d="M72 56 C90 50 96 62 88 72 C83 79 74 80 69 77" stroke={c.terracotta} strokeWidth={7} strokeLinecap="round" fill="none" />
        <Path d="M16 50 C32 45 60 45 77 50 C77 66 73 82 64 91 C54 94 38 94 29 91 C20 82 16 66 16 50 Z" fill={c.terracotta} />
        <Ellipse cx={46.5} cy={50} rx={30} ry={5} fill={c.terracottaDeep} />
        <Path d="M24 68 q7 -7 14 0 t14 0 t14 0" stroke={c.butter} strokeWidth={4} strokeLinecap="round" fill="none" />
      </Svg>
    </View>
  );
}
function Steam({ dim, left, wait }: { dim: number; left: number; wait: number }) {
  const { reduceMotion } = useDemo();
  const t = useSharedValue(0.5);
  useEffect(() => {
    if (reduceMotion) { t.value = 0.5; return undefined; }
    t.value = 0;
    t.value = withDelay(wait, withRepeat(withTiming(1, { duration: 3600, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(t);
  }, [t, wait, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: dim * (0.12 - t.value * 0.24) }, { translateX: Math.sin(t.value * Math.PI * 2) * 3 }, { scaleY: 0.3 + Math.sin(t.value * Math.PI) * 0.7 }, { scaleX: Math.sin(t.value * Math.PI) }] }), [dim]);
  return (
    <Reanimated.View style={[{ position: 'absolute', left: dim * left, top: dim * 0.02 }, moved]}>
      <Svg width={dim * 0.2} height={dim * 0.42} viewBox="0 0 20 42"><Path d="M10 40 C2 32 17 26 10 18 C4 11 14 8 11 2" stroke={c.peach} strokeWidth={4} strokeLinecap="round" fill="none" /></Svg>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  body: { flex: 1, gap: sp[12], marginBottom: -sp[24], paddingTop: sp[8], justifyContent: 'space-between' },
  bodyBig: { marginBottom: 0 },
  table: { flexDirection: 'row', alignItems: 'flex-end' },
  vase: { marginLeft: -sp[8] },
  cup: { position: 'absolute', right: sp[8], bottom: 0 },
  slips: { gap: sp[8] },
  slip: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: sp[18], paddingVertical: sp[10], minHeight: size.touch + sp[4] },
  ends: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: sp[8] },
});
