import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { haptic } from '../../features/shared/motion';
import { countLabel } from '../intake/model';
import { Button, laneOf, p, Round, Txt, useLarge } from './kit';
import { buildMove } from './model';
import { Counter, run, Stride, useStill } from './motion';
import { u } from './setup.tokens';
import { Fold } from './setupParts';
import { previewText } from './textSize';
import { FigureCredit, TurnFigure } from './TurnFigure';

const squat = buildMove('squat', 1, 8, 'lb');

/** Reps with less on one side and more on the other. The number itself can be typed over. */
function Reps({ reps, change }: { reps: number; change(reps: number): void }) {
  const [typed, setTyped] = useState<string>();
  const size = u.practice.number * Math.min(1.3, previewText);
  const move = (by: 1 | -1) => { haptic('selection'); setTyped(undefined); change(Math.max(1, Math.min(100, reps + by))); };
  return (
    <View style={s.reps}>
      <Round icon="minus" label="Less reps" size={u.practice.step} fill={p.theme.card} disabled={reps <= 1} onPress={() => move(-1)} />
      <View style={s.number}>
        <TextInput value={typed ?? `${reps}`} keyboardType="number-pad" inputMode="numeric" selectTextOnFocus maxLength={3} accessibilityLabel="Reps" testID="intake-reps" maxFontSizeMultiplier={1.3}
          onChangeText={text => {
            const digits = text.replace(/\D/g, '');
            setTyped(digits);
            if (Number(digits) >= 1 && Number(digits) <= 100) change(Number(digits));
          }}
          onBlur={() => setTyped(undefined)} returnKeyType="done"
          style={[s.input, { fontSize: size, height: size * 1.25 }]} />
        <Txt role="detail" color={p.theme.muted} center>{reps === 1 ? 'rep' : 'reps'}</Txt>
      </View>
      <Round icon="plus" label="More reps" size={u.practice.step} fill={p.theme.card} disabled={reps >= 100} onPress={() => move(1)} />
    </View>
  );
}

/** One set, logged the way it is in a workout, beside a person doing it. */
export function PracticeSet({ reps, confirmed, change, undo }: { reps: number; confirmed: boolean; change(reps: number): void; undo(): void }) {
  const screen = useWindowDimensions();
  const [room, setRoom] = useState<number>(0);
  const size = Math.min(u.practice.most, Math.max(u.practice.least, room || screen.height * 0.36));
  return (
    <>
      <View style={s.room} onLayout={({ nativeEvent: { layout } }) => { if (layout.height) setRoom(Math.floor(layout.height)); }}>
        <TurnFigure move={squat} size={size} playing={!confirmed} label="Squat, shown by a person. Drag to turn" />
        <View style={s.credit} pointerEvents="none"><FigureCredit /></View>
      </View>
      {confirmed ? (
        <Stride from="below" far={14}>
          <View style={s.logged}>
            <View style={s.tick}><Icon name="check" size={p.size.iconS} color={p.theme.onAction} /></View>
            <View style={s.fill} accessibilityLiveRegion="polite" aria-live="polite"><Txt role="title">Squat, {countLabel(reps, 'rep')}</Txt></View>
            <Button compact kind="plain" icon="undo-2" label="Undo set" text="Undo" onPress={undo} testID="intake-undo-set" />
          </View>
        </Stride>
      ) : (
        <View style={s.dial}>
          <Reps reps={reps} change={change} />
          <Txt role="detail" color={p.theme.muted} center>No need to squat now. This one isn’t saved.</Txt>
        </View>
      )}
    </>
  );
}

/* ---------- two sets compared ---------- */

const example = 6;

function Bar({ share, color, wait }: { share: number; color: string; wait: number }) {
  const still = useStill();
  const grown = useSharedValue(still ? share : 0);
  useEffect(() => { grown.value = still ? share : withDelay(wait, withTiming(share, run(900))); }, [grown, share, still, wait]);
  const width = useAnimatedStyle(() => ({ width: `${grown.value * 100}%` as const }));
  return <View style={s.bed}><Animated.View style={[s.bar, { backgroundColor: color }, width]} /></View>;
}

/** Two sets of the same exercise as two bars that grow from the same start. */
export function TwoSets({ reps }: { reps: number }) {
  const large = useLarge();
  const [open, setOpen] = useState(false);
  const most = Math.max(reps, example);
  const gap = reps - example;
  const sets = [{ title: 'Example set', short: 'Example', value: example, tone: laneOf(2) }, { title: 'Your practice set', short: 'Yours', value: reps, tone: laneOf(0) }];
  return (
    <>
      <View style={s.pair}>
        {sets.map(({ title, short, value, tone }, i) => (
          <View key={title} accessible accessibilityLabel={`${title}, ${countLabel(value, 'rep')}`} style={s.set}>
            <View style={[s.setWords, large && s.stack]}>
              <Txt role="detail" color={p.theme.muted}>{short}</Txt>
              <View style={s.count}><Counter value={`${value}`} size={u.counter.big} fresh label=" " maxScale={1.2} /><Txt>{value === 1 ? 'rep' : 'reps'}</Txt></View>
            </View>
            <Bar share={value / most} color={tone.fill} wait={200 + i * 260} />
          </View>
        ))}
      </View>
      <Txt role="lead">{gap === 0 ? 'Both sets have the same number of reps.' : `Your practice set has ${Math.abs(gap)} ${gap > 0 ? 'more' : 'fewer'} ${Math.abs(gap) === 1 ? 'rep' : 'reps'}.`}</Txt>
      <View>
        <Fold label="What goes in Progress?" open={open} toggle={() => setOpen(!open)} />
        {open && <Stride from="below" far={12}><Txt role="detail">Once you save a workout, Progress compares sets of the same exercise at the same weight.</Txt></Stride>}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  room: { flexGrow: 1, minHeight: u.practice.least, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  credit: { position: 'absolute', right: 0, bottom: 0 },
  dial: { gap: p.space.s },
  reps: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  number: { alignItems: 'center', flexShrink: 1 },
  input: { width: u.practice.number * 2.2, padding: 0, textAlign: 'center', color: p.theme.ink, fontFamily: p.font.figure, backgroundColor: p.color.clear, borderWidth: 0, outlineWidth: 0 },
  logged: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.big },
  tick: { width: p.size.avatar, height: p.size.avatar, borderRadius: p.size.avatar, backgroundColor: p.theme.action, alignItems: 'center', justifyContent: 'center' },
  pair: { gap: p.space.xl, paddingTop: p.space.l },
  set: { gap: p.space.s },
  setWords: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  stack: { flexDirection: 'column', alignItems: 'flex-start' },
  count: { flexDirection: 'row', alignItems: 'baseline', gap: p.space.xs },
  bed: { height: u.pair.bar, borderRadius: p.radius.pill, backgroundColor: p.theme.soft, overflow: 'hidden' },
  bar: { height: u.pair.bar, borderRadius: p.radius.pill },
});
