// One panel with two sides: the movement and its cues. A tap or a swipe turns it over, and it follows the finger while it
// turns. A strip along the bottom always shows what is on the side facing away.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, View, type ViewStyle } from 'react-native';
import type { Exercise, Side } from './model';
import { Person } from './person/Person';
import { PersonThumb } from './person/PersonThumb';
import { s } from './styles.tokens';
import { c, size, turn as K } from './tokens';
import { Icon, Round, T, useRoom } from './ui';

const at = (side: Side) => (side === 'move' ? 0 : 1);
/** The browser keeps scrolling up and down; sideways belongs to the panel. */
const SIDEWAYS = Platform.OS === 'web' ? ({ touchAction: 'pan-y', cursor: 'pointer' } as unknown as ViewStyle) : null;

export function Panel({ exercise, side, onTurn, cue, set, resting, note }: {
  exercise: Exercise; side: Side; onTurn: (side: Side) => void; /** The cue to think about in this set. */ cue: number; /** The set it belongs to, from 1. */ set: number; resting: boolean;
  /** Why the panel opened on this side, when an earlier workout decided it. */ note?: string;
}) {
  const { calm, height } = useRoom();
  const angle = useRef(new Animated.Value(at(side))).current, base = useRef(at(side)), wide = useRef(1), dragged = useRef(0), shown = useRef(side);
  const [busy, setBusy] = useState(false), [tall, setTall] = useState(0);
  // The movement plays when this side comes into view, then stands still until it is asked again.
  const [run, setRun] = useState(calm || resting || side === 'cues' ? 0 : 1), [playing, setPlaying] = useState(false), [quarter, setQuarter] = useState(0), [live, setLive] = useState(false);
  const restless = useRef(resting); restless.current = resting;

  const settle = useCallback((to: number, ms: number) => {
    const next: Side = Math.abs(to) % 2 ? 'cues' : 'move', done = () => { base.current = at(next); angle.setValue(at(next)); setBusy(false); };
    if (next !== shown.current) { shown.current = next; onTurn(next); setRun((n) => (next === 'move' && !calm && !restless.current ? Math.abs(n) + 1 : 0)); }
    if (calm) { done(); return; }
    setBusy(true); base.current = to;
    Animated.timing(angle, { toValue: to, duration: ms, easing: Easing.bezier(0.22, 0.8, 0.24, 1), useNativeDriver: Platform.OS !== 'web' }).start(({ finished }) => { if (finished) done(); });
  }, [angle, calm, onTurn]);
  const flip = useCallback(() => { if (Date.now() - dragged.current < 350) return; settle(shown.current === 'move' ? 1 : 0, K.ms); }, [settle]);

  const pan = useMemo(() => {
    const start = { angle: 0 };
    const end = (dx: number, vx: number) => {
      dragged.current = Date.now(); const by = dx / wide.current, home = at(shown.current);
      settle(Math.abs(by) > K.sure || Math.abs(vx) > K.flick ? home + Math.sign(dx || vx) : home, K.backMs);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > K.slop && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
      onPanResponderGrant: () => { angle.stopAnimation(); start.angle = at(shown.current); setBusy(true); },
      onPanResponderMove: (_, g) => { if (!calm) angle.setValue(start.angle + Math.max(-1, Math.min(1, g.dx / wide.current))); },
      onPanResponderRelease: (_, g) => end(g.dx, g.vx), onPanResponderTerminate: () => end(0, 0), onPanResponderTerminationRequest: () => false,
    });
  }, [angle, calm, settle]);
  useEffect(() => () => angle.stopAnimation(), [angle]);

  const turned = (offset: number) => ({ transform: [{ perspective: K.perspective },
    { rotateY: angle.interpolate({ inputRange: [-3, 3], outputRange: [`${-540 + offset}deg`, `${540 + offset}deg`] }) },
    { scale: angle.interpolate({ inputRange: [-1, -0.5, 0, 0.5, 1, 1.5, 2], outputRange: [1, K.dip, 1, K.dip, 1, K.dip, 1] }) }] });
  /** The side that faces away takes no taps, no focus and no reading; it only has to be visible while the panel turns. */
  const facing = (mine: Side) => ({ 'aria-hidden': side !== mine, importantForAccessibility: side === mine ? 'auto' as const : 'no-hide-descendants' as const, accessibilityElementsHidden: side !== mine, pointerEvents: side === mine ? 'auto' as const : 'none' as const });
  const away = (mine: Side) => (side !== mine && !busy ? HIDDEN : null);
  const now = exercise.cues[cue], tight = tall > 0 && tall < size.tight;

  return (
    <View style={[s.panel, SIDEWAYS, { minHeight: Math.min(size.leastPanel, height * 0.5) }]} testID="wk2-panel" {...pan.panHandlers}
      onLayout={(e) => { wide.current = Math.max(1, e.nativeEvent.layout.width); setTall(e.nativeEvent.layout.height); }}>
      <Animated.View style={[s.side, { backgroundColor: resting && live ? c.moveRest : c.move }, turned(0), away('move')]} {...facing('move')} testID="wk2-side-move">
        <Pressable style={s.stage} onPress={flip} accessible={false} focusable={false} testID="wk2-tap-move">
          <Person exercise={exercise} run={run} quarter={quarter} resting={resting} reduceMotion={calm} label={`${exercise.name}, shown by a person`} onPlaying={setPlaying} onLive={() => setLive(true)} />
          {/* A still picture has nothing to play or turn. */}
          {live ? <View style={s.stageButtons}>
            <Round icon={playing ? 'pause' : 'play'} label={playing ? 'Stop the movement' : 'Show the movement again'} testID="wk2-play" style={s.stageButton} onPress={() => setRun((n) => (playing ? 0 : Math.abs(n) + 1 + (n ? 0 : Date.now())))} />
            <Round icon="around" label="Look from another side" testID="wk2-around" style={s.stageButton} onPress={() => setQuarter((n) => n + 1)} />
          </View> : null}
        </Pressable>
        <Strip side="cues" onPress={flip} label={`Turn over to the cues. For set ${set}: ${now.say}`} small={`Cue for set ${set}`} text={now.say} />
      </Animated.View>
      <Animated.View style={[s.side, { backgroundColor: c.move }, turned(180), away('cues')]} {...facing('cues')} testID="wk2-side-cues">
        <ScrollView style={[s.fill, s.deep, s.under]} contentContainerStyle={s.grow} showsVerticalScrollIndicator={false}>
          <Pressable style={[s.cues, tight && s.cuesTight]} onPress={flip} accessible={false} focusable={false} testID="wk2-tap-cues">
            <View style={s.cueNow}>
              <T role="small" color={c.cuesSoft}>{note ?? `Cue for set ${set}`}</T>
              <T role={tight ? 'cueTight' : 'cue'} face="strong" color={c.cuesText} accessibilityRole="header" testID="wk2-cue-now">{now.say}</T>
              <T role={tight ? 'body' : 'lead'} color={c.cuesText}>{now.how}</T>
            </View>
            <View style={s.others}>
              {exercise.cues.filter((q) => q !== now).map((q) => <T key={q.say} role={tight ? 'body' : 'lead'} color={c.cuesSoft}>{q.say}</T>)}
            </View>
          </Pressable>
        </ScrollView>
        <Strip side="move" onPress={flip} label="Turn over to see the movement" small="On the other side" text="The movement" exercise={exercise} />
      </Animated.View>
      {/* While it turns, neither side lies flat enough to be tapped, so a tap anywhere turns it back. */}
      {busy ? <Pressable style={s.over} onPress={flip} accessible={false} focusable={false} testID="wk2-tap-turning" /> : null}
    </View>
  );
}
const HIDDEN = Platform.OS === 'web' ? ({ visibility: 'hidden' } as unknown as ViewStyle) : ({ opacity: 0 } as const);

/** The edge of the far side: its colour, and what is waiting there. */
function Strip({ side, small, text, label, onPress, exercise }: { /** The side it leads to. */ side: Side; small: string; text: string; label: string; onPress: () => void; exercise?: Exercise }) {
  const deep = side === 'cues';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} testID={`wk2-to-${side}`}
      style={({ pressed }) => [s.strip, { backgroundColor: deep ? (pressed ? c.cuesDown : c.cues) : pressed ? c.moveDown : c.move }]}>
      {exercise ? <PersonThumb exercise={exercise} /> : null}
      <View style={s.fill}>
        <T role="small" color={deep ? c.cuesSoft : c.soft}>{small}</T>
        <T role="body" face="strong" color={deep ? c.cuesText : c.ink}>{text}</T>
      </View>
      <Icon name="over" color={deep ? c.cuesText : c.ink} />
    </Pressable>
  );
}
