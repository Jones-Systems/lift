// Paused: the clock stops and the sun sinks to the horizon. Keep going is always in reach; help comes in plain choices.
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { EXERCISES, PAUSE_OPENERS } from '../t09t10core/data';
import { useSheet } from '../t09t10core/sheet';
import { useStage } from '../t09t10core/stage';
import { elapsedSeconds, mmss, plural, sessionCounts, setText, useDemo, type Session } from '../t09t10core/store';
import { CoachPanel } from './Coach';
import { Btn, Closer, Icon, Press, Txt, useScale09, type IconName } from './kit';
import { c, k, round09, size09, sp, type09 } from './kit.tokens';
import { SwapList } from './Swap';
import { ActionRow, MainBtn, Push } from './WorkoutParts';
import { SkyWash } from './WorkoutSky';
import { restSky, w, ws } from './Workout.tokens';

export function PauseScreen({ session }: { session: Session }) {
  const { act } = useDemo();
  const { openSheet } = useSheet();
  const { width, height, top, bottom, compact } = useStage();
  const { scale, large } = useScale09();
  const { done, total } = sessionCounts(session);
  const seconds = elapsedSeconds(session, 0);
  const slim = compact && !large;
  // A little larger text: rows and a lower sky, so every choice still fits above the button.
  const rows = slim || large || scale > 1.05;
  const [words, setWords] = useState(0);
  // With large text the words need the whole width, so the sun sits underneath them instead of beside them.
  const dusk = large ? words + w.pauseRoom : slim ? words + sp.s20 : top + height * (rows ? 0.22 : 0.3);
  const resume = () => act({ type: 'resume', now: Date.now() });
  const finish = () => act({ type: 'finish', now: Date.now() });
  const blob = rows ? '100%' : (width - size09.gutter * 2 - sp.s12) / 2;
  return (
    <View style={[ws.screen, ws.paused]} testID="t09-paused">
      <ScrollView style={k.fill} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: sp.s16 }}>
        <LowSun width={width} height={dusk} low={slim} size={large ? w.pauseSun : dusk * (slim ? 0.74 : 0.66 / scale)} x={width * (large ? 0.76 : slim ? 0.84 + (scale - 1) * 0.6 : 0.72 + (scale - 1) * 0.2)} />
        <View onLayout={(event) => setWords(event.nativeEvent.layout.height)} style={[k.gutter, { paddingTop: top + (slim ? 0 : sp.s8), minHeight: large || slim ? 0 : dusk, marginBottom: large ? w.pauseRoom : 0 }]}>
          <Txt role="hero" heading live>Paused</Txt>
          <Txt role="strong" label={`Your clock is stopped at ${plural(Math.floor(seconds / 60), 'minute')}`}>{`Clock stopped at ${mmss(seconds)}`}</Txt>
          <Txt role="strong">{`${done} of ${plural(total, 'set')} done`}</Txt>
        </View>
        <View style={[k.gutter, ws.pauseBody, slim && ws.pauseSlim]}>
          <Txt role="heading" heading>{rows ? 'Need a hand?' : 'Take your time. Need a hand?'}</Txt>
          <View style={[ws.pauseBlobs, slim && ws.pauseSlim]}>
            <Blob slim={rows} width={blob} order={0} icon="cloud" label={PAUSE_OPENERS[0].label} onPress={() => openSheet({ title: 'Let’s look after you', body: <Unwell /> })} testID="t09-unwell" />
            <Blob slim={rows} width={blob} order={1} icon="repeat" label={PAUSE_OPENERS[1].label} onPress={() => openSheet({ title: 'Let’s adjust this', body: <NotWorking /> })} testID="t09-notworking" />
            <Blob slim={rows} width={blob} order={2} icon="message-circle" label="Ask the coach" onPress={() => openSheet({ title: 'Your coach', body: <CoachPanel openers={PAUSE_OPENERS} /> })} testID="t09-coach" />
            {done > 0 ? <Blob slim={rows} width={blob} order={3} icon="flag" label="Finish here and save" onPress={finish} testID="t09-finish-here" /> : null}
          </View>
          <View style={k.center}>
            <Press onPress={() => openSheet({ title: 'Leave without saving?', body: <Leave done={done} /> })} label="Leave without saving" testID="t09-leave" style={ws.textButton}><Txt role="strong" style={ws.underline}>Leave without saving</Txt></Press>
          </View>
        </View>
      </ScrollView>
      <View style={ws.pinned}><ActionRow bottom={bottom + sp.s8}><MainBtn label="Keep going" icon="play" onPress={resume} testID="t09-resume" /></ActionRow></View>
    </View>
  );
}

function Blob({ slim, width, order, icon, label, onPress, testID }: { slim: boolean; width: number | '100%'; order: number; icon: IconName; label: string; onPress: () => void; testID: string }) {
  const { of } = useScale09();
  // Room for two lines of words under the icon, so neighbours stand level.
  const tall = sp.s40 + sp.s8 + sp.s32 + type09.strong.lineHeight * 2 * of('strong');
  return (
    <Closer delay={order * 70} from={0.86} lift={sp.s16} style={{ width }}>
      <Push tone="cream" radius={round09.pebble} onPress={onPress} label={label} face={slim ? ws.pauseLine : [ws.pauseBlob, { minHeight: tall }]} testID={testID}>
        <View style={ws.pauseIcon}><Icon name={icon} size={size09.iconSmall} color={c.ink} /></View>
        <Txt role="strong">{label}</Txt>
      </Push>
    </Closer>
  );
}

/** The sun half below the horizon, its light breathing slowly while you wait. */
function LowSun({ width, height, size, x, low }: { width: number; height: number; size: number; x: number; low: boolean }) {
  const { reduce } = useStage();
  const near = useSharedValue(reduce ? 1 : 0);
  // On a small phone the hills lie lower, so the words above them stay on open sky.
  const sunk = low ? w.hill * 0.26 : 0;
  const horizon = height - w.hill * 0.28 + sunk / 2;
  const breath = useSharedValue(0);
  useEffect(() => {
    if (!reduce) {
      near.value = withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) });
      breath.value = withRepeat(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }), -1, true);
    }
    return () => cancelAnimation(breath);
  }, [reduce, near, breath]);
  const sink = useAnimatedStyle(() => ({ transform: [{ translateY: (near.value - 1) * size * 0.5 }] }));
  const inner = useAnimatedStyle(() => ({ transform: [{ scale: w.ringNear + breath.value * 0.08 }] }));
  const outer = useAnimatedStyle(() => ({ transform: [{ scale: w.ringFar + breath.value * 0.2 }] }));
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View pointerEvents="none" style={[ws.dawn, { height }]}>
      <View style={ws.cover}><SkyWash {...restSky.dusk} /></View>
      <Reanimated.View style={[k.absolute, { left: x - size / 2, top: horizon - size * 0.56 }, round, sink]}>
        <Reanimated.View style={[ws.cover, ws.sunLight, round, outer]} /><Reanimated.View style={[ws.cover, ws.sunLight, round, inner]} />
        <View style={[ws.cover, ws.sunPlain, round]} />
      </Reanimated.View>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={k.absolute}>
        <Ellipse cx={width * 0.2} cy={height + w.hill * 0.56 + sunk} rx={width * 0.8} ry={w.hill} fill={c.white} opacity={0.5} />
        <Ellipse cx={width * 0.74} cy={height + w.hill * 0.72 + sunk / 2} rx={width * 1.1} ry={w.hill} fill={c.white} />
      </Svg>
    </View>
  );
}

function Unwell() {
  const { state, act } = useDemo();
  const { openSheet, closeSheet } = useSheet();
  const saved = state.session ? sessionCounts(state.session).done : 0;
  return (
    <View style={ws.sheetBody}>
      <Txt>{PAUSE_OPENERS[0].reply}</Txt>
      <Btn label="I’ll sit for a while" icon="pause" onPress={closeSheet} />
      {saved > 0 ? <Btn tone="white" label="Finish here and save" onPress={() => { closeSheet(); act({ type: 'finish', now: Date.now() }); }} /> : null}
      <Btn tone="white" label="Talk to the coach" onPress={() => { act({ type: 'ask', opener: PAUSE_OPENERS[0] }); openSheet({ title: 'Your coach', body: <CoachPanel openers={PAUSE_OPENERS} /> }); }} />
    </View>
  );
}

const LIGHTER = { kg: -2.5, reps: -3, seconds: -10 } as const;
function NotWorking() {
  const { state, act } = useDemo();
  const { closeSheet } = useSheet();
  const { session } = state;
  if (!session) return null;
  const entry = session.items[session.ex];
  const exercise = EXERCISES[entry.exerciseId];
  const back = (change: () => void) => { closeSheet(); act({ type: 'resume', now: Date.now() }); change(); };
  const weighted = session.draft.kg > 0;
  const now = { ...session.draft };
  const easier = weighted ? { ...now, kg: Math.max(0, now.kg + LIGHTER.kg) } : { ...now, reps: Math.max(1, now.reps + (exercise.timed ? LIGHTER.seconds : LIGHTER.reps)) };
  const lighten = () => back(() => {
    act({ type: 'rest-done' });
    act(weighted ? { type: 'draft', field: 'kg', delta: LIGHTER.kg } : { type: 'draft', field: 'reps', delta: exercise.timed ? LIGHTER.seconds : LIGHTER.reps });
  });
  return (
    <View style={ws.sheetBody}>
      <Txt>{`No problem at all. Keep the ${exercise.name.toLowerCase()} and make it easier, or choose another move.`}</Txt>
      <Btn label={weighted ? 'Make it lighter' : 'Do a little less'} icon="chevron-down" onPress={lighten} hint={`This set becomes ${setText(exercise, easier)}`} />
      <Txt role="label" color={c.soft} align="center">{`This set becomes ${setText(exercise, easier)}`}</Txt>
      <Txt role="heading" heading>Or choose another move</Txt>
      <SwapList exerciseId={exercise.id} taken={session.items.map((item) => item.exerciseId)} onPick={(id) => back(() => act({ type: 'swap-now', exerciseId: id }))} />
    </View>
  );
}

function Leave({ done }: { done: number }) {
  const { act } = useDemo();
  const { closeSheet } = useSheet();
  return (
    <View style={ws.sheetBody}>
      <Txt>{done > 0 ? `That’s fine too. Your ${plural(done, 'set')} from today won’t be kept.` : 'That’s fine too. Nothing has been logged yet, so there’s nothing to lose.'}</Txt>
      <Btn label="Stay with my workout" onPress={closeSheet} testID="t09-stay" />
      <Btn tone="coral" label="Leave without saving" onPress={() => { closeSheet(); act({ type: 'discard' }); }} testID="t09-discard" />
    </View>
  );
}
