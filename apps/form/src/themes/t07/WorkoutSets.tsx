// This movement's sets as balls on a ribbon: done ones are full, the one being done is the largest, the rest wait.
import { useEffect, useRef, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { numberText, setText } from '../core/library';
import type { Session, SessionSet } from '../core/model';
import { currentItem } from '../core/model';
import { Glyph, Pill, Roll, springOf, Squash, Txt, useCalm } from './kit';
import { c, fade, radius, sp, type Hue } from './tokens';
import type { Launch } from './Track';

type Props = { session: Session; tone: Hue; across: number; large: boolean; launch: RefObject<Launch | null>; onGo: (set: number) => void; onUndo: () => void };

export function SetBalls({ session, tone, across, large, launch, onGo, onUndo }: Props) {
  const item = currentItem(session);
  const { sets, exerciseId } = item;
  const at = session.at.set;
  const label = (set: SessionSet, n: number) => `Set ${n + 1} of ${sets.length}, ${setText(exerciseId, set)}${set.done ? ', done' : n === at ? ', now' : ''}`;
  const heading = (
    <View style={[s.heading, large && s.headingLarge]}>
      <View style={s.count} accessible accessibilityLabel={`Set ${at + 1} of ${sets.length}${sets[at].done ? ', done' : ''}`}>
        <Txt role="heading" color={tone.on}>{'Set '}</Txt><Roll role="heading" text={String(at + 1)} color={tone.on} />
      </View>
      {sets[at].done ? <Pill small tone="white" label="Undo" hint={`Marks set ${at + 1} as not done`} onPress={onUndo} style={s.undo} />
        : <Txt role="body" color={tone.on}>{`${large ? ' ' : ''}of ${sets.length}`}</Txt>}
    </View>
  );
  // Large text needs more room than a ball has once there are more than three.
  if (large && sets.length > 3) {
    return (
      <View style={s.list}>
        {heading}
        {sets.map((set, n) => (
          <Squash key={n} label={label(set, n)} state={{ selected: n === at }} onPress={() => onGo(n)} style={[s.long, { backgroundColor: n === at ? tone.on : c.white }]}>
            {set.done ? <Glyph name="check" size={24} color={n === at ? tone.base : c.ink} weight={3.6} /> : null}
            <Txt role="body" color={n === at ? tone.base === tone.on ? c.white : lightOn(tone) : c.ink} style={s.shrink}>{setText(exerciseId, set)}</Txt>
          </Squash>
        ))}
      </View>
    );
  }
  const long = large || sets.length > 4;
  const space = across - sp[48] - (long ? 0 : sp[96]);
  const size = Math.min(large ? sp[104] : sp[64], Math.floor(space / sets.length) - sp[6]);
  return (
    <View style={long ? s.list : s.row}>
      {heading}
      <View style={[s.balls, long ? null : s.fill]}>
        {sets.length > 1 ? <View style={[s.string, { backgroundColor: tone.on }]} /> : null}
        {sets.map((set, n) => (
          <Ball key={n} set={set} here={n === at} tone={tone} size={size} reps={exerciseId === 'plank' ? `${set.reps}s` : String(set.reps)} label={label(set, n)} onPress={() => onGo(n)}
            launch={n === at ? launch : null} />
        ))}
      </View>
    </View>
  );
}
/** Text on the dark or light `on` colour of a field. */
const lightOn = (tone: Hue) => (tone.on === c.white ? c.ink : c.white);

function Ball({ set, here, tone, size, reps, label, onPress, launch }: { set: SessionSet; here: boolean; tone: Hue; size: number; reps: string; label: string; onPress: () => void; launch: RefObject<Launch | null> | null }) {
  const calm = useCalm();
  const place = useRef<View | null>(null);
  const swell = useSharedValue(here ? (calm ? 1.12 : 0.8) : 1);
  useEffect(() => { const to = here ? 1.12 : 0.94; swell.value = calm ? to : withSpring(to, springOf('bounce')); }, [here, calm, swell]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: swell.value }] }));
  // The next logged set takes off from here.
  const measure = () => { if (launch) place.current?.measureInWindow((x, y, width, height) => { launch.current = { x: x + width / 2, y: y + height / 2 }; }); };
  useEffect(() => { measure(); });
  const ink = here ? lightOn(tone) : set.done ? c.ink : tone.on;
  return (
    <View ref={place} onLayout={measure} collapsable={false}>
      <Reanimated.View style={grow}>
        <Squash label={label} give={0.16} state={{ selected: here }} onPress={onPress} style={[s.ball, { width: size, height: size, borderRadius: size / 2 }]}>
          <View style={[s.under, { backgroundColor: tone.base }]} />
          <View style={[s.under, here ? { backgroundColor: tone.on } : set.done ? s.done : [s.waiting, { borderColor: tone.on }]]} />
          <Txt role={set.kg > 0 ? 'strong' : 'lead'} color={ink} style={s.tight}>{reps}</Txt>
          {set.kg > 0 ? <Txt role="small" color={ink} style={s.tight}>{`${numberText(set.kg)} kg`}</Txt> : null}
          {set.done ? <View style={[s.tick, { backgroundColor: tone.on }]}><Glyph name="check" size={14} color={lightOn(tone)} weight={4.6} /></View> : null}
        </Squash>
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  list: { gap: sp[8] },
  heading: { minWidth: sp[96], minHeight: sp[56], justifyContent: 'center' },
  headingLarge: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'flex-start', minHeight: 0 },
  count: { flexDirection: 'row' },
  undo: { marginTop: sp[2] },
  balls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  string: { position: 'absolute', left: sp[24], right: sp[24], height: sp[6], borderRadius: radius.pill, opacity: fade.faint },
  ball: { alignItems: 'center', justifyContent: 'center' },
  under: { ...StyleSheet.absoluteFill, borderRadius: radius.pill },
  done: { backgroundColor: c.white },
  waiting: { borderWidth: sp[2] },
  tight: { marginVertical: -sp[1] },
  tick: { position: 'absolute', right: -sp[4], top: -sp[2], width: sp[22], height: sp[22], borderRadius: sp[12], alignItems: 'center', justifyContent: 'center' },
  long: { minHeight: sp[56], flexDirection: 'row', alignItems: 'center', gap: sp[8], paddingHorizontal: sp[20], paddingVertical: sp[10], borderRadius: radius.card },
});
