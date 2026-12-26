// The week as seven beads on a gentle arc: a full ball with a check for a day that is done, a big ball for the chosen day,
// a ring for a planned one and a small dot for rest. Today's bead carries the date.
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { dateOf, longDate } from '../core/history';
import { doneOn, plannedOn, type State } from '../core/model';
import { useThemeText } from '../core/useFormApp';
import { Glyph, springOf, Squash, Txt, useCalm } from './kit';
import { c, sp, time } from './tokens';

/** Monday to Sunday of this week, as days from today. */
const DAYS = [-2, -1, 0, 1, 2, 3, 4] as const;
const RISE = sp[18];
const BIG = sp[48];

/** Height of the arc at a share `t` of its width: highest in the middle. */
const arch = (t: number) => RISE * (1 - (2 * t - 1) ** 2);

export function WeekArc({ state, selected, onSelect, ink, ground }: { state: State; selected: number; onSelect: (day: number) => void; ink: string; ground: string }) {
  const { width: screen } = useWindowDimensions();
  const width = Math.min(screen, 402);
  const { large } = useThemeText();
  return (
    <View accessibilityRole="tablist" style={s.week}>
      <Svg width={width} height={sp[96]} style={s.line} aria-hidden>
        <Path d={`M0 ${sp[52] + RISE - arch(0)}Q${width / 2} ${sp[52] - RISE} ${width} ${sp[52] + RISE - arch(1)}`} stroke={ink} strokeOpacity={0.22} strokeWidth={5} fill="none" />
      </Svg>
      {DAYS.map((day, i) => {
        const done = doneOn(state, day).some((entry) => entry.kind === 'workout');
        const plan = plannedOn(state, day);
        const what = done ? 'done' : plan ? `${plan.title}, planned` : 'rest day';
        return (
          <Bead key={day} order={i} lift={RISE - arch((i + 0.5) / 7)}>
            <Squash role="tab" give={0.2} onPress={() => onSelect(day)} state={{ selected: day === selected }} style={s.target}
              label={`${longDate(day)}${day === 0 ? ', today' : ''}, ${what}`}>
              <Txt role={day === 0 ? 'smallStrong' : 'small'} color={ink}>{large ? dateOf(day).weekdayShort.slice(0, 2) : day === 0 ? 'Today' : dateOf(day).weekdayShort}</Txt>
              <View style={s.slot}>
                {day === selected ? (
                  <View style={[s.big, { backgroundColor: ink }]}>
                    {done ? <Glyph name="check" size={26} color={ground} weight={3.6} /> : <Txt role="lead" color={ground}>{dateOf(day).date}</Txt>}
                  </View>
                ) : done ? <View style={[s.done, { backgroundColor: ink }]}><Glyph name="check" size={18} color={ground} weight={4} /></View>
                  : plan ? <View style={[s.ring, { borderColor: ink, backgroundColor: ground }]} /> : <View style={[s.dot, { backgroundColor: ink }]} />}
              </View>
            </Squash>
          </Bead>
        );
      })}
    </View>
  );
}

/** Beads roll in along the line, one after another. */
function Bead({ order, lift, children }: { order: number; lift: number; children: React.ReactNode }) {
  const calm = useCalm();
  const at = useSharedValue(calm ? 0 : -sp[36]);
  useEffect(() => { at.value = calm ? 0 : withDelay(order * time.stagger * 0.7, withSpring(0, springOf('swing'))); }, [at, calm, order]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateX: at.value }] }));
  return <Reanimated.View style={[s.bead, { marginTop: lift }, roll]}>{children}</Reanimated.View>;
}

const s = StyleSheet.create({
  week: { flexDirection: 'row', paddingHorizontal: sp[4] },
  line: { position: 'absolute', left: 0, top: 0 },
  bead: { flex: 1 },
  target: { alignItems: 'center', minHeight: sp[72], paddingVertical: sp[2] },
  slot: { height: BIG, alignItems: 'center', justifyContent: 'center' },
  big: { width: BIG, height: BIG, borderRadius: BIG / 2, alignItems: 'center', justifyContent: 'center' },
  done: { width: sp[32], height: sp[32], borderRadius: sp[16], alignItems: 'center', justifyContent: 'center' },
  ring: { width: sp[26], height: sp[26], borderRadius: sp[14], borderWidth: sp[5] },
  dot: { width: sp[12], height: sp[12], borderRadius: sp[6] },
});
