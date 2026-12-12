import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { cancelAnimation, Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon } from '../../features/shared/icons';
import { figureCycleMs, figureDemoCycles, PaperFigure } from '../../features/shared/illustration';
import { MotionProvider, useReduceMotion } from '../../features/shared/motionProvider';
import { useAppActive } from '../../features/training/useAppActive';
import { AthleteGrip, workoutGrip } from '../athlete/grip';
import type { Move, Theme } from '../contract';
import { Type } from '../kit';

function Studio({ theme }: { theme: Theme }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="xMidYMax meet">
        {theme.id === 'pace' ? (
          <G>
            <Path d="M11 171 62 46 347 23 292 163Z" fill="#B5E4EB" />
            <Path d="M22 178 304 154 293 177 12 201Z" fill="#FFCE56" />
            <Path d="M306 182 354 72M317 182 354 98M328 182 354 123"
              stroke="#F15839" strokeWidth={6} fill="none" />
            <Path d="M38 107 79 13M26 107 67 13" stroke={theme.ink} strokeWidth={3} fill="none" />
            <Path d="M262 37 249 66M278 36 265 65M294 35 281 64" stroke={theme.paper} strokeWidth={9} fill="none" />
          </G>
        ) : theme.id === 'grove' ? (
          <G>
            <Path d="M48 192C6 106 87 33 179 25S338 79 313 192Z" fill={theme.soft} />
            <Circle cx={239} cy={62} r={29} fill="#FFCE7B" />
            <Path d="M23 194Q55 139 100 151T205 149Q286 117 330 192Z" fill="#BCD7AD" />
            <Path d="M4 186Q44 166 83 171T194 179Q278 154 355 184Q338 214 184 207T4 186" fill="#93BC98" />
            <Path d="M46 189Q23 150 39 114Q65 149 46 189M56 190Q47 161 84 142Q83 179 56 190M46 193Q12 189 8 156Q38 159 46 193"
              fill="#32715B" />
            <Path d="M310 188Q296 129 333 96Q348 131 310 188M303 191Q267 184 274 136Q305 143 303 191M313 189Q326 155 355 153Q348 183 313 189"
              fill="#51854E" />
            <Path d="M64 146Q58 124 74 118Q91 135 64 146M307 136Q279 129 289 108Q309 114 307 136" fill="#E77D4E" />
          </G>
        ) : (
          <G>
            <Circle cx={182} cy={109} r={92} fill="#FFE5AA" />
            <Path d="M47 150Q84 114 149 144T252 138Q282 120 317 150L287 183H71Z" fill="#F8BE90" />
            <Path d="M12 184Q85 151 148 169T242 164Q318 141 350 179Q318 200 173 199T12 184" fill="#B8DFE2" />
            <Path d="M63 83 45 74M82 58 66 42M113 36 104 17M282 77 298 60M297 100 320 93M260 49 269 31"
              fill="none" stroke="#F6B448" strokeWidth={6} strokeLinecap="round" />
            <Path d="M7 120Q9 110 32 111Q45 88 62 110Q89 110 92 120ZM239 92Q244 82 258 83Q274 57 294 82Q315 83 321 92Z"
              fill="#D6EEEF" />
          </G>
        )}
      </Svg>
    </View>
  );
}

type Props = { move: Move; loadKg?: number; theme: Theme; reduced: boolean; visible: boolean; short: boolean; sideControls: boolean };

export function Movement({ move, loadKg = move.kg, theme, reduced, visible, short, sideControls }: Props) {
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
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
  const duration = figureCycleMs(move.movement) * cycles * (slow ? 2 : 1);
  const elapsed = useSharedValue(0);
  const phase = useDerivedValue(() => (elapsed.value * cycles) % 1);
  const running = size > 0 && animated && visible && playing && active;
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
              <Studio theme={theme} />
              <MotionProvider reduceMotion={reduced || reduceMotion}>
                <AthleteGrip.Provider value={grip}>
                  <PaperFigure style={[StyleSheet.absoluteFill, s.figure]} movement={move.movement} size={size}
                    state={animated ? 'demo' : 'still'} progress={phase} testID="workout-figure"
                    label={hasDemo ? `${squatPattern ? 'Squat' : move.name} demonstration` : undefined} />
                </AthleteGrip.Provider>
              </MotionProvider>
            </View>
          </View>
        </View>
        {animated ? (
          <View style={beside ? s.sidePlayback : s.playback}>
            <Pressable accessibilityRole="button" accessibilityLabel={playLabel} onPress={toggle}
              style={({ pressed }) => [s.play, beside && s.sidePlay, pressed && { backgroundColor: theme.soft }]}>
              <Icon name={playing ? 'pause' : 'play'} size={18} color={theme.ink} />
              <Type theme={theme} role="caption" style={{ fontFamily: theme.bold }}>{playLabel}</Type>
            </Pressable>
            <View style={[beside ? s.sideDivider : s.divider, { backgroundColor: theme.line }]} />
            <Pressable accessibilityRole="button" accessibilityLabel={slow ? 'Half speed. Switch to normal speed' : 'Normal speed. Switch to half speed'}
              onPress={() => setSlow(!slow)} style={({ pressed }) => [s.play, beside && s.sidePlay, pressed && { backgroundColor: theme.soft }]}>
              <Icon name="gauge" size={18} color={theme.ink} />
              <Type theme={theme} role="caption" style={{ fontFamily: theme.bold }}>{slow ? '0.5×' : '1×'}</Type>
            </Pressable>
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
  note: { textAlign: 'center' },
  noteShort: { fontSize: v3.typeSize.pt14, lineHeight: v3.leading.pt18 },
});
