// How often and how long. One enormous number, seven days where training days come up as suns and rest days stay
// quiet rings, and three clock faces. The sentence below reads the week back in words.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { DAY_NAMES } from '../../shared/controls/model';
import { Say, useLook } from '../look';
import { DAY_KEYS, MINUTE_CHOICES, addDay, dropDay, type DayKey, type Minutes } from '../model';
import { Ask, RoundButton, Settle, type Explain } from '../parts';
import { focus, measure as M } from '../tokens';
import type { StepProps } from '../types';
import { Heading, Sub } from './bits';
import { page as P } from './screentokens';

export const WHY_REST: Explain = {
  title: 'How much is enough?', picture: 'armchair',
  body: [
    'Two or three days is a good, steady start. Rest days are part of the plan: they are when you recover.',
    'CDC’s general adult target includes muscle-strengthening activity on at least two days a week. You don’t have to begin there.',
    'General information, not medical advice.',
  ],
  source: { text: 'CDC, Adult Activity: An Overview', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html' },
};

export function daysInWords(days: readonly DayKey[]): string {
  const names = DAY_KEYS.filter((day) => days.includes(day)).map((day) => DAY_NAMES[day]);
  if (names.length === 0) return 'No days yet, and that’s fine. Tap one when you know.';
  if (names.length === 7) return 'Every day. Easy ones count too.';
  return names.length === 1 ? `${names[0]}s.` : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`;
}

export function WeekStep({ a, set, ask }: StepProps) {
  const look = useLook();
  const count = a.days.length;
  const rows = look.small || look.roomy ? [DAY_KEYS.slice(0, 4), DAY_KEYS.slice(4)] : [DAY_KEYS];
  const flip = (day: DayKey) => set({ days: DAY_KEYS.filter((d) => (d === day ? !a.days.includes(day) : a.days.includes(d))) });
  return (
    <View>
      <Heading title="How often feels right?" />
      <View style={s.count}>
        <RoundButton glyph="minus" label="Fewer days" off={count === 0} onPress={() => set({ days: dropDay(a.days) })} testID="ets-days-less" size={M.button} />
        <View style={s.number} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${count} ${count === 1 ? 'day' : 'days'} a week`}>
          <Settle key={count} from={1.12}><Say role="number" align="center">{String(count)}</Say></Settle>
          <Say role="strong" align="center">{count === 1 ? 'day a week' : 'days a week'}</Say>
        </View>
        <RoundButton glyph="plus" label="More days" off={count === 7} onPress={() => set({ days: addDay(a.days) })} testID="ets-days-more" size={M.button} />
      </View>
      {rows.map((row) => (
        <View key={row[0]} style={s.days}>
          {row.map((day) => <Day key={day} day={day} short={rows.length > 1} on={a.days.includes(day)} onPress={() => flip(day)} />)}
          {rows.length > 1 && row.length < rows[0].length ? <View style={s.day} /> : null}
        </View>
      ))}
      <Say role="body" accessibilityLiveRegion="polite" style={s.words}>{daysInWords(a.days)}</Say>
      <Sub>How long each time?</Sub>
      <View accessibilityRole="radiogroup" style={[s.dials, look.roomy && s.dialsRoomy]}>
        {MINUTE_CHOICES.map((choice, i) => (
          <Dial key={choice.minutes} minutes={choice.minutes} moves={choice.moves} size={((look.width - M.gutter * 2 - P.dialGap * 2) / 3) * (P.dialSmall + i * P.dialStep)} on={a.minutes === choice.minutes}
            onPress={() => set({ minutes: choice.minutes })} />
        ))}
      </View>
      <Ask label="How much is enough?" onPress={() => ask(WHY_REST)} testID="ets-ask-rest" />
    </View>
  );
}

function Day({ day, short, on, onPress }: { day: DayKey; short: boolean; on: boolean; onPress: () => void }) {
  const { c, still } = useLook();
  const up = useSharedValue(on ? 1 : 0);
  useEffect(() => { up.value = still ? (on ? 1 : 0) : withSpring(on ? 1 : 0, focus.hop); }, [on, still, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 8 }, { scale: 0.6 + up.value * 0.4 }] }));
  return (
    <Pressable testID={`ets-day-${day}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={DAY_NAMES[day]}
      accessibilityHint={on ? 'Makes it a rest day' : 'Makes it a training day'} onPress={onPress} style={s.day}>
      <Reanimated.View style={rise}>
        <Svg width={P.sunMax} height={P.sunMax} viewBox="0 0 46 46">
          {on ? (
            <G>
              <G stroke={c.ink} strokeWidth={1.8} strokeLinecap="round">
                {Array.from({ length: 12 }, (_, i) => <Path key={i} d="M23 3 V6.6" transform={`rotate(${i * 30} 23 23)`} />)}
              </G>
              <Circle cx={23} cy={23} r={12.5} fill={c.outlineWidth ? c.art.sun : c.art.tomato} stroke={c.ink} strokeWidth={c.outlineWidth ? 2 : 0} />
            </G>
          ) : <Circle cx={23} cy={23} r={12.5} fill="none" stroke={c.ink} strokeWidth={2.6} />}
        </Svg>
      </Reanimated.View>
      <Say role={on ? 'strong' : 'body'} align="center">{DAY_NAMES[day].slice(0, short ? 3 : 1)}</Say>
    </Pressable>
  );
}

/** A clock face filled with the minutes, drawn a little bigger for longer sessions. */
function Dial({ minutes, moves, size, on, onPress }: { minutes: Minutes; moves: number; size: number; on: boolean; onPress: () => void }) {
  const look = useLook();
  const { c } = look;
  const angle = (minutes / 60) * Math.PI * 2;
  const x = 50 + 43 * Math.sin(angle);
  const y = 50 - 43 * Math.cos(angle);
  const ink = on ? c.onChosen : c.tileInk;
  return (
    <Pressable testID={`ets-minutes-${minutes}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${minutes} minutes, ${moves} moves`} onPress={onPress} style={s.dial}>
      <Settle key={on ? 'on' : 'off'} from={on ? 1.12 : 1}>
        <View style={[s.face, { width: size, height: size }]}>
          <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
            <Circle cx={50} cy={50} r={48} fill={on ? c.chosen : c.tile} stroke={c.edge} strokeWidth={c.edgeWidth} />
            <Path d={`M50 7 A43 43 0 ${minutes > 30 ? 1 : 0} 1 ${x} ${y}`} stroke={on ? c.tick : c.art.tomato} strokeWidth={P.dialStroke} strokeLinecap="round" fill="none" />
          </Svg>
          <Say role="title" color={ink} style={{ fontSize: size * 0.36, lineHeight: size * 0.4 }}>{String(minutes)}</Say>
        </View>
      </Settle>
      <Say role="small" align="center">{`${moves} moves`}</Say>
    </Pressable>
  );
}

const s = StyleSheet.create({
  count: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  number: { alignItems: 'center', flex: 1 },
  days: { flexDirection: 'row', gap: P.dayGap, marginTop: M.tight },
  day: { flex: 1, minHeight: P.dayHeight, alignItems: 'center', justifyContent: 'center' },
  words: { paddingBottom: M.gap },
  dials: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: M.tight, paddingBottom: M.tight, gap: P.dialGap },
  dialsRoomy: { flexWrap: 'wrap', justifyContent: 'center' },
  dial: { alignItems: 'center', gap: M.tight / 2 },
  face: { alignItems: 'center', justifyContent: 'center' },
});
