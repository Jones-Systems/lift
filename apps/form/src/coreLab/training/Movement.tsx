import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon, type IconName } from '../../features/shared/icons';
import { figureCycleMs, figureDemoCycles, PaperFigure } from '../../features/shared/illustration';
import { fadeTiming } from '../../features/shared/motion';
import { PressFeedback } from '../../features/shared/motionPrimitives';
import { MotionProvider, useReduceMotion } from '../../features/shared/motionProvider';
import { useAppActive } from '../../features/training/useAppActive';
import { AthleteGrip, workoutGrip } from '../athlete/grip';
import { moveFor } from '../athlete3d/moves';
import { BODY_CREDIT, FIGURE_FLOOR, FIGURE_METRE, type StageHandle } from '../athlete3d/stage';
import { athleteLoaded, Turntable } from '../athlete3d/Turntable';
import type { Move, Theme } from '../contract';
import { Type } from '../kit';
import { Backdrop, type Sets } from './Backdrop';

const unlogged: Sets = { count: 0, total: 0 };

type Props = {
  move: Move; loadKg?: number; theme: Theme; reduced: boolean; visible: boolean; short: boolean; sideControls: boolean; sets?: Sets;
};

function Control({ theme, icon, label, spoken, onPress, beside }: {
  theme: Theme; icon: IconName; label: string; spoken?: string; onPress(): void; beside: boolean;
}) {
  return (
    <PressFeedback accessibilityLabel={spoken ?? label} onPress={onPress} style={[s.play, beside && s.sidePlay]}>
      <Icon name={icon} size={18} color={theme.ink} />
      <Type theme={theme} role="caption" style={{ fontFamily: theme.bold }}>{label}</Type>
    </PressFeedback>
  );
}

export function Movement({ move, loadKg = move.kg, theme, reduced, visible, short, sideControls, sets = unlogged }: Props) {
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [playing, setPlaying] = useState(true);
  // The turnable athlete stands in for the flat one as soon as it is ready. Null while that is not known yet.
  const [live, setLive] = useState<boolean | null>(null);
  const table = useRef<StageHandle | null>(null);
  const active = useAppActive();
  const reduceMotion = useReduceMotion();
  const hasDemo = !['stand', 'tpose', 'side'].includes(move.movement);
  const grip = workoutGrip(move.movement, move.id, move.name, move.weighted ? loadKg : 0);
  const squatPattern = move.weighted && move.movement === 'squat' && grip !== 'goblet';
  const animated = hasDemo && !reduced && !reduceMotion;
  // Fit the backdrop and athlete to one shared floor. Only unused headroom
  // in the square rig can extend above the scene, never the backdrop itself.
  const low = ['bridge', 'press', 'deadbug', 'push', 'plank'].includes(move.movement)
    || (!animated && move.movement === 'squat');
  const fraction = low ? 0.67 : move.movement === 'row' ? 0.84 : 1;
  const size = Math.min(bounds.width, bounds.height / fraction);
  const beside = animated && sideControls;
  const cycles = figureDemoCycles(move.movement) ?? 3;
  const duration = figureCycleMs(move.movement) * cycles;
  const elapsed = useSharedValue(0);
  const phase = useDerivedValue(() => (elapsed.value * cycles) % 1);
  const turns = hasDemo ? moveFor(move.movement, grip === 'goblet') : null;
  const turnable = turns !== null && live === true;
  const running = size > 0 && animated && visible && playing && active && !turnable;
  const flat = useSharedValue(turns && athleteLoaded() ? 0 : 1);
  useEffect(() => {
    if (turns && athleteLoaded() && live === null) return;
    flat.value = withTiming(turnable ? 0 : 1, fadeTiming(reduced || reduceMotion));
  }, [flat, live, reduced, reduceMotion, turnable, turns]);
  const flatStyle = useAnimatedStyle(() => ({ opacity: flat.value }));
  useEffect(() => {
    if (!running) return;
    const left = Math.round((1 - elapsed.value) * duration);
    elapsed.value = withTiming(1, { duration: left, easing: Easing.linear }, finished => {
      if (finished) scheduleOnRN(setPlaying, false);
    });
    return () => cancelAnimation(elapsed);
  }, [duration, elapsed, running]);

  const toggle = () => {
    if (!playing && elapsed.value >= 1) elapsed.value = 0;
    setPlaying(!playing);
  };
  const playLabel = playing ? 'Pause demo' : 'Play demo';
  return (
    <View style={s.panel}>
      <View style={[s.panel, beside && s.beside]}>
        <View style={[s.stage, short && s.stageShort]} onLayout={({ nativeEvent: { layout } }) => {
          if (layout.width && layout.height && (layout.width !== bounds.width || layout.height !== bounds.height)) {
            setBounds({ width: layout.width, height: layout.height });
          }
        }}>
          <View style={[StyleSheet.absoluteFill, s.center, !size && s.unmeasured]}>
            <View style={{ width: '100%', height: size * fraction }}>
              <Backdrop theme={theme} {...sets} />
              <Reanimated.View style={[StyleSheet.absoluteFill, flatStyle]} pointerEvents="none"
                accessibilityElementsHidden={turnable} importantForAccessibility={turnable ? 'no-hide-descendants' : 'auto'} aria-hidden={turnable}>
              <MotionProvider reduceMotion={reduced || reduceMotion}>
                <AthleteGrip.Provider value={grip}>
                  <PaperFigure style={[StyleSheet.absoluteFill, s.figure]} movement={move.movement} size={size}
                    state={animated ? 'demo' : 'still'} progress={phase} testID="workout-figure"
                    label={hasDemo ? `${squatPattern ? 'Squat' : move.name} demonstration` : undefined} />
                </AthleteGrip.Provider>
              </MotionProvider>
              </Reanimated.View>
              {turns && size > 0 && (
                <Turntable move={turns} edition={theme.id} playing={animated && visible && playing && active} rounds={cycles} calm={reduced || reduceMotion}
                  metre={size * FIGURE_METRE} lift={size * FIGURE_FLOOR} turnable onLive={setLive} onDone={() => setPlaying(false)} handle={table}
                  testID="workout-athlete" label={`${squatPattern ? 'Squat' : move.name} demonstration. Drag sideways to turn.`} />
              )}
              {turnable && <Text style={[s.credit, { color: theme.muted, fontFamily: theme.body }]} maxFontSizeMultiplier={1.2}>{BODY_CREDIT}</Text>}
            </View>
          </View>
        </View>
        {animated || turnable ? (
          <View style={beside ? s.sidePlayback : s.playback}>
            {animated && <Control theme={theme} icon={playing ? 'pause' : 'play'} label={playLabel} onPress={toggle} beside={beside} />}
            {animated && turnable && <View style={[beside ? s.sideDivider : s.divider, { backgroundColor: theme.line }]} />}
            {turnable && <Control theme={theme} icon="rotate-3d" label="Turn" spoken="Turn the figure" onPress={() => table.current?.turn()} beside={beside} />}
          </View>
        ) : !hasDemo ? <Type theme={theme} role="caption" color={theme.muted}>No demo for this movement yet.</Type> : null}
      </View>
      {squatPattern && <Type theme={theme} role="caption" style={[s.note, short && s.noteShort]} color={theme.muted}>The demo shows the squat without a weight.</Type>}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { flexGrow: 1, justifyContent: 'center' },
  beside: { flexDirection: 'row', gap: v3.space.s6 },
  stage: { flexGrow: 1, minHeight: v3.size.pt164, maxHeight: v3.size.pt378, overflow: 'hidden' },
  stageShort: { minHeight: v3.size.pt92, maxHeight: v3.size.pt270 },
  unmeasured: { opacity: 0 },
  center: { justifyContent: 'center' },
  figure: { alignItems: 'center', justifyContent: 'flex-end' },
  playback: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  sidePlayback: { minWidth: v3.size.pt120, justifyContent: 'center', alignItems: 'center' },
  play: { minWidth: v3.size.pt76, minHeight: v3.size.touchMinimum, paddingHorizontal: v3.space.s12, flexDirection: 'row', gap: v3.space.s6,
    alignItems: 'center', justifyContent: 'center', borderRadius: v3.radius.r16 },
  divider: { width: v3.size.pt1, height: v3.size.pt16 },
  sidePlay: { paddingHorizontal: v3.space.s6, alignSelf: 'stretch' },
  sideDivider: { width: `${v3.percent.p70}%` as const, height: v3.size.pt1 },
  credit: { position: 'absolute', right: 0, left: 0, bottom: 0, textAlign: 'center', fontSize: v3.size.pt10, lineHeight: v3.size.pt12 },
  note: { textAlign: 'center' },
  noteShort: { fontSize: v3.typeSize.pt14, lineHeight: v3.leading.pt18 },
});
