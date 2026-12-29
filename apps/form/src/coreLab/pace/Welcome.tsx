import { useEffect, useId, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { FIGURE_FLOOR, FIGURE_METRE } from '../athlete3d/stage';
import { Turntable } from '../athlete3d/Turntable';
import type { WelcomeProps } from '../contract';
import { Button, p, Page, Txt, useLarge } from './kit';
import { run, useStill } from './motion';
import { Masthead } from './print';
import { QUARTER, Standing } from './standing';
import { previewText } from './textSize';
import { FigureCredit } from './TurnFigure';
import { w } from './welcome.tokens';

/** The hour before: a cooler light over the page that lifts once, so the morning comes up on arrival. */
function Before({ still }: { still: boolean }) {
  const id = `before${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const left = useSharedValue(still ? 0 : 1);
  useEffect(() => { left.value = still ? 0 : withDelay(200, withTiming(0, run(w.morning, Easing.inOut(Easing.cubic)))); }, [left, still]);
  const lift = useAnimatedStyle(() => ({ opacity: left.value }));
  return (
    <Animated.View pointerEvents="none" style={[s.sky, lift]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {w.before.map((color, i, all) => <Stop key={color} offset={i / (all.length - 1)} stopColor={color} />)}
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** Stands at ease, does one slow squat after arriving, and can be turned with a finger. */
function Person({ size, still }: { size: number; still: boolean }) {
  const [live, setLive] = useState(false);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (still || !live) return;
    const timer = setTimeout(() => setMoving(true), w.wait);
    return () => clearTimeout(timer);
  }, [live, still]);
  return (
    <View style={{ width: size, height: size }}>
      {!live && <Standing height={size} style={s.middle} />}
      {!still && <Turntable move="squat" person="a" playing={moving} rounds={1} calm={false} facing={QUARTER} turnable metre={size * FIGURE_METRE} lift={size * FIGURE_FLOOR}
        label="A person in a T-shirt, standing at ease. Drag to turn" onLive={setLive} onDone={() => setMoving(false)} />}
    </View>
  );
}

/** First hello: the morning comes up over one person, a warm line and a way in. */
export function Welcome({ reduced, onStart, onQuick, onSignIn }: WelcomeProps) {
  const quiet = useStill();
  const still = quiet || reduced;
  const screen = useWindowDimensions();
  const large = useLarge();
  const [room, setRoom] = useState(0);
  const small = screen.height < w.short || screen.width < w.narrow || large;
  const [fontSize, lineHeight] = (small ? w.type.small : w.type.headline).map(size => size * previewText);
  // Very large text needs the room. A person cut off at the chest is worse than none.
  const shown = room > 0 && previewText * screen.fontScale < w.person.leave;
  const size = Math.min(w.person.most, Math.max(w.person.least, room));
  return (
    <View style={s.fill}>
      <Before still={still} />
      <Page style={s.page} foot={(
        <View style={s.foot}>
          <Button label="Get started" onPress={onStart} testID="pace-start" />
          <Button kind="plain" label="Have a look around" onPress={onQuick} testID="pace-quick" />
        </View>
      )}>
        <View style={s.top}>
          <Masthead title="Form" />
          <Button kind="plain" label="Sign in" onPress={onSignIn} testID="pace-sign-in" style={s.sign} />
        </View>
        <View style={s.words}>
          <Txt role="hero" header style={{ fontSize, lineHeight }}>{'Get stronger\nat your own pace'}</Txt>
          <Txt role="detail" color={p.theme.muted}>Short, friendly workouts that fit your week.</Txt>
        </View>
        <View style={[s.room, previewText * screen.fontScale < w.person.leave && s.stand]} onLayout={({ nativeEvent: { layout } }) => { if (layout.height) setRoom(Math.floor(layout.height)); }}>
          {shown && <Person key={still ? 'still' : 'live'} size={size} still={still} />}
          {shown && <View style={s.credit} pointerEvents="none"><FigureCredit /></View>}
        </View>
      </Page>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  // Reaches past the safe area, so the whole screen changes light together.
  sky: { position: 'absolute', left: 0, right: 0, top: -p.space.huge * 2, bottom: -p.space.huge * 2 },
  middle: { position: 'absolute', alignSelf: 'center' },
  page: { flexGrow: 1, gap: 0, paddingBottom: 0 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: p.size.touch },
  sign: { marginRight: -p.space.ml },
  words: { gap: p.space.s, paddingTop: p.space.l },
  room: { flexGrow: 1, flexShrink: 0, alignItems: 'center', justifyContent: 'flex-end', marginHorizontal: -p.space.l, paddingLeft: w.person.right, overflow: 'hidden' },
  stand: { minHeight: w.person.least },
  credit: { position: 'absolute', right: p.space.l, bottom: 0 },
  foot: { gap: p.space.xxs },
});
