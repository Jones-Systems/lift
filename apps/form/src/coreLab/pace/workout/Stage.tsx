import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAppActive } from '../../../features/training/useAppActive';
import { FIGURE_FLOOR, type StageHandle } from '../../athlete3d/stage';
import { p, Txt, useLarge, useSkin } from '../kit';
import type { PaceMove } from '../model';
import { Tap, useStill } from '../motion';
import { FigureCredit, TurnFigure } from '../TurnFigure';
import { lying } from './Track';
import { w } from './workout.tokens';

const t = w.stage;

/** An arrow that curves round both ways, for turning someone about. */
function TurnArrow({ color }: { color: string }) {
  return (
    <Svg width={26} height={20} viewBox="0 0 26 20">
      <Path d="M4 5C4 17 22 17 22 5M1 8.4L4 4.6L7.4 8M18.6 8L22 4.6L25 8.4" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * The person doing the exercise, as large as the space allows. A tap on them stops the movement and starts it again.
 * Where they can be turned, a finger or the button does it.
 */
export function Stage({ move, kg, min }: { move: PaceMove; kg: number; done?: number; min: number }) {
  const still = useStill();
  const awake = useAppActive();
  const large = useLarge();
  const { theme } = useSkin();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [playing, setPlaying] = useState(true);
  const [turns, setTurns] = useState(false);
  const turning = useRef<StageHandle | null>(null);
  const from = useRef(0);
  // A finger that moved sideways was turning them.
  const press = ({ nativeEvent }: GestureResponderEvent) => { if (Math.abs(nativeEvent.pageX - from.current) < t.slip) setPlaying(!playing); };
  const { width } = size;
  // The credit keeps its own line under the feet, there or not, so nothing moves when it arrives.
  const height = size.height - p.credit.lineHeight;
  // The picture is a square with room above the head. Only the part with the person in it has to fit.
  const part = lying(move) ? t.lying : move.movement === 'overhead' ? 1 : t.tall;
  const person = Math.min(width, height / part);
  // Someone lying down leaves space above them, so they come up a little from the bottom.
  const lift = lying(move) ? Math.max(0, height - person * part) * t.lift : 0;
  return (
    <View style={[s.stage, { minHeight: min }]} onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width && layout.height && (Math.abs(layout.width - width) > 1 || Math.abs(layout.height - size.height) > 1)) setSize({ width: layout.width, height: layout.height });
    }}>
      {size.height > 0 && (
        <>
          <Pressable disabled={still} onPressIn={event => { from.current = event.nativeEvent.pageX; }} onPress={press} accessibilityRole={still ? undefined : 'button'} testID="workout-demo"
            accessibilityLabel={still ? undefined : playing ? 'Pause the demonstration' : 'Play the demonstration'} accessibilityHint={still ? undefined : 'Drag sideways to see it from another side'}
            style={[s.person, { left: (width - person) / 2 + width * t.aside, top: height - lift - person * (1 - FIGURE_FLOOR * 0.35) }]}>
            <TurnFigure move={{ ...move, kg }} size={person} playing={!still && playing} paused={!awake} label={`${move.name}, shown by the athlete`} testID="workout-figure" handle={turning} onTurnable={setTurns} />
          </Pressable>
          <View style={s.credit} pointerEvents="none"><FigureCredit /></View>
          <View style={s.controls} pointerEvents="box-none">
            {turns ? (
              <Tap label="Drag to turn" hint="Tap to turn the athlete a quarter round" onPress={() => turning.current?.turn()} testID="workout-turn" style={s.turn}>
                <TurnArrow color={theme.muted} />{!large && <Txt role="small" color={theme.muted}>Drag to turn</Txt>}
              </Tap>
            ) : <View />}
            {!still && !large && <View style={s.hint} pointerEvents="none"><Txt role="small" color={theme.muted}>{playing ? 'Tap to stop' : 'Tap to start'}</Txt></View>}
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  stage: { flexGrow: 1, flexShrink: 1, marginHorizontal: -p.space.l, overflow: 'hidden' },
  person: { position: 'absolute' },
  controls: { position: 'absolute', left: p.space.s, right: p.space.s, top: 0, flexDirection: 'row', justifyContent: 'space-between' },
  turn: { minHeight: t.play, minWidth: t.play, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: p.space.s, paddingHorizontal: p.space.m },
  hint: { minHeight: t.play, justifyContent: 'center', paddingHorizontal: p.space.m },
  credit: { position: 'absolute', left: p.space.l, bottom: 0 },
});
