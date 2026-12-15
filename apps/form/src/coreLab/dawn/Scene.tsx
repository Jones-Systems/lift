import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { cancelAnimation, Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { PaperFigure, figureCycleMs, type FigureMovement } from '../../features/shared/illustration';
import { MotionProvider, useReduceMotion } from '../../features/shared/motionProvider';
import { useAppActive } from '../../features/training/useAppActive';
import type { Entry, SceneProps } from '../contract';
import { Athlete } from './Athlete';
import { Equipment, Mat, StudioFloor, StudioProps, WindowLight } from './Studio';
import { Sunrise } from './Sunrise';

const frame = { width: '100%', height: '100%', viewBox: '0 0 400 312', style: StyleSheet.absoluteFill };

// Two sleeves meeting in the same patch of sunlight.
function HighFive() {
  return (
    <G>
      <Circle cx={200} cy={154} r={129} fill="#FFE6AA" />
      <Circle cx={202} cy={150} r={108} fill="#FFD065" />
      <Path fill="#AB563D" stroke="#FFFAEE" strokeWidth={3} d="M306 253L212 153Q193 136 193 108L191 71Q194 60 199 65L219 110L222 92Q227 87 230 97L240 139L341 222Z" />
      <Path fill="#E08C61" d="M233 145L218 152L291 230L310 215Z" />
      <Path fill="#366675" stroke="#FFFAEE" strokeWidth={3} d="M367 234L320 276L264 211L306 177Z" />
      <Path fill="#244658" d="M320 272L267 212L282 200Z" />
      <Path fill="#F29F70" stroke="#FFFAEE" strokeWidth={3} d="M64 211L166 137L173 91Q177 81 182 91L184 106L198 64Q203 55 207 69L209 124L193 157L105 255Z" />
      <Path fill="#D5754B" d="M104 251L88 235L187 151L208 118L193 156Z" />
      <Path fill="#438C78" stroke="#FFFAEE" strokeWidth={3} d="M27 239L103 171L146 218L79 278Z" />
      <Path fill="#1C6654" d="M80 275L66 263L132 205L146 216Z" />
      <Path fill="none" stroke="#1B5148" strokeLinecap="round" strokeWidth={6} d="M169 55L150 31M190 43L185 12M215 43L229 20M239 61L261 49" />
    </G>
  );
}

function ArmSpan() {
  return (
    <G>
      <Path fill="#294F65" d="M177 152L220 152L228 267H211L199 190L189 267H170Z" />
      <Path fill="#D67A53" d="M190 72H209V99L347 101Q355 108 344 113H59Q46 107 57 102L190 99Z" />
      <Path fill="#F9BF47" stroke="#FFF8E9" strokeWidth={2} d="M132 96L188 93Q199 103 211 93L265 96V118H223L222 157H176L175 118H132Z" />
      <Circle cx={200} cy={65} r={21} fill="#E79567" />
      <Path fill="#183F3C" d="M181 73C171 45 194 35 211 44Q228 51 219 72L206 55L183 67Z" />
      <Path fill="#193D38" d="M189 262V273H155Q154 266 172 262ZM211 262V273H245Q245 266 226 262Z" />
      <Path d="M57 79V56H86M342 79V56H313M57 216V240H86M342 216V240H313" fill="none" stroke="#4E9387" strokeWidth={5} />
    </G>
  );
}

function Exercise({ movement, unit, reduced, practice, count }: {
  movement: FigureMovement; unit: number; reduced: boolean; practice: boolean; count: number;
}) {
  const previous = useRef(count);
  const cycles = useSharedValue(practice ? count : 0);
  const progress = useDerivedValue(() => cycles.value % 1);
  const active = useAppActive();
  useEffect(() => {
    // Rapid taps redirect the same phase through the remaining reps.
    // Undo, backgrounding and Reduce Motion go straight to a settled pose.
    const added = count > previous.current;
    previous.current = count;
    if (practice) {
      cycles.value = active && !reduced && added
        ? withTiming(count, { duration: 940, easing: Easing.linear }) : count;
    } else {
      cycles.value = 0;
      if (active && !reduced) {
        cycles.value = withTiming(1, { duration: figureCycleMs(movement), easing: Easing.linear });
      }
    }
    return () => cancelAnimation(cycles);
  }, [active, count, movement, practice, cycles, reduced]);
  // Keep the rig's contact line (226 of 240 units) on the mat.
  const size = 280 * unit;
  return (
    <MotionProvider reduceMotion={reduced}>
      <PaperFigure movement={movement} size={size} decorative state="demo" progress={progress} paused={!active}
        style={{ position: 'absolute', left: 60 * unit, top: 6 * unit }} />
    </MotionProvider>
  );
}

type StudioSceneProps = SceneProps & { entries?: readonly Entry[] };

export const Scene = memo(function Scene({ kind, height, reduced, movement, entries, count = 0, total = 0 }: StudioSceneProps) {
  const systemReduced = useReduceMotion();
  const still = reduced || systemReduced;
  const { width } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const unit = Math.min((measured || width) / 400, height / 312);
  const welcome = kind === 'welcome';
  const room = welcome || (kind === 'today' && !count);
  const fan = kind === 'recap' || kind === 'progress' || (kind === 'today' && count > 0)
    || kind === 'practice' || kind === 'workout' || (kind === 'plan' && total > 0);
  const exercise = welcome || kind === 'recap' ? undefined : movement;
  const showAthlete = welcome || kind === 'today' || kind === 'ready' || count > 0;
  return (
    <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      onLayout={event => setMeasured(event.nativeEvent.layout.width)}
      style={{ height, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: unit * 400, height: unit * 312 }}>
        {kind === 'community' ? <Svg {...frame}><HighFive /></Svg> : (
          <>
            {fan && <Sunrise count={count} total={total} entries={entries} width={unit * 400} animate={kind === 'recap' && !still} />}
            <Svg {...frame}>
              {room && <WindowLight />}
              {kind === 'ready' && (
                <G>
                  <Circle cx={200} cy={154} r={123} fill="#FFDD8C" />
                  <Path fill="#FCB65F" d="M84 196Q204 215 319 127Q338 223 244 271L147 268Z" />
                  <Path fill="#A5DAD3" d="M20 97L49 110L37 126Z M336 49L350 28L358 58Z M318 173L360 157L353 176Z" />
                  <Path fill="#E88A5A" d="M67 20L92 43L74 51Z M349 84L386 69L375 97Z M26 159L48 174L24 186Z" />
                </G>
              )}
              {kind === 'plan' && !fan && (
                <G>
                  <Circle cx={192} cy={153} r={122} fill="#FFE9B9" />
                  <Path fill="#F6C56D" d="M73 166Q132 209 311 149Q302 259 187 265Q95 259 73 166Z" />
                </G>
              )}
              <StudioFloor />
              {room ? <StudioProps /> : kind === 'plan' || kind === 'progress' || kind === 'workout' ? <Equipment /> : null}
              <Mat />
            </Svg>
            {exercise === 'tpose' ? <Svg {...frame}><ArmSpan /></Svg>
              : exercise ? (
                <Exercise movement={exercise} unit={unit} practice={kind === 'practice'} count={count} reduced={still} />
              ) : showAthlete && (
                <Athlete width={unit * 400} reduced={still || (!welcome && kind !== 'recap')}
                  finish={kind === 'recap' || kind === 'progress' || kind === 'ready' || count > 0} />
              )}
          </>
        )}
      </View>
    </View>
  );
});
