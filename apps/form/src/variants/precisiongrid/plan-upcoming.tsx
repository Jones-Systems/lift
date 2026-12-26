// What is coming, as one long line of music: each workout is its score, and the small dots between are days off. Tap one
// to read it below.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { exercise, plural, UPCOMING } from '../session/catalog';
import { useSeen } from '../session/reveal';
import { useStage } from '../session/stage';
import { Dot } from './dots';
import { Align, Glide } from './motion';
import { PLAN as P } from './plan.tokens';
import { Score } from './score';
import { C, G, M, SIZE } from './tokens';
import { Tap, Txt } from './ui';

const dayNumber = (day: string) => Number(day.split(' ')[1]);
/** Days off after each workout, until the next one. */
const daysOff = UPCOMING.map((item, index) => (UPCOMING[index + 1] ? dayNumber(UPCOMING[index + 1].day) - dayNumber(item.day) - 1 : 0));

export function Upcoming() {
  const { fontScale } = useStage();
  const [ref, seen] = useSeen();
  const [open, setOpen] = useState<number | null>(null);
  const shown = open === null ? null : UPCOMING[open];
  const wide = P.upcoming * Math.min(fontScale, P.upcomingGrow);
  const lefts = UPCOMING.map((_, index) => daysOff.slice(0, index).reduce((sum, days) => sum + wide + days * P.offPitch + G.m4, 0));
  const total = (lefts[lefts.length - 1] ?? 0) + wide;
  return (
    <View ref={ref} style={s.section}>
      <Txt as="heading" accessibilityRole="header" style={s.inset}>Coming up</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}>
        <View style={{ width: total }}>
          <View style={s.line}>
            {UPCOMING.map((item, index) => (
              <Tap key={item.day} accessibilityLabel={`${item.when}, ${item.day}: ${item.workout.title}, ${item.workout.minutes} minutes`} accessibilityState={{ expanded: open === index }} onPress={() => setOpen(open === index ? null : index)}
                hold={{ position: 'absolute', left: lefts[index], width: wide }} style={s.item}>
                <View style={s.stems}><Score key={seen ? 'in' : 'out'} moves={item.workout.moves} size="large" enter={seen} origin={[-index * 2, 0]} width={wide} /></View>
                <Txt as="smallStrong">{item.when}, {item.day}</Txt>
                <Txt as="lead">{item.workout.title}</Txt>
                <Txt as="small" color={C.quiet}>{item.workout.minutes} minutes</Txt>
              </Tap>
            ))}
            {daysOff.flatMap((days, index) => Array.from({ length: days }, (_, day) => (
              <Dot key={`${index}-${day}`} size={P.upcomingDot} color={C.planned} enter={seen} delay={(index * 4 + day) * M.waveStep * 2} style={[s.off, { left: lefts[index] + wide + day * P.offPitch, top: P.upcomingStem - P.upcomingDot * 2 }]} />
            )))}
            {open === null ? null : <Glide x={lefts[open] - P.mark - G.m1} y={P.upcomingStem + G.m4} style={s.mark}><Dot size={P.mark} color={C.red} enter /></Glide>}
          </View>
        </View>
      </ScrollView>
      {shown ? (
        <Align key={open} x={P.slide} style={s.read}>
          <Txt color={C.quiet}>{shown.workout.why}</Txt>
          {shown.workout.moves.map((move) => <Txt key={move.exercise}><Txt as="strong">{exercise(move.exercise).name}</Txt>, {plural(move.sets.length, 'set')}</Txt>)}
        </Align>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  section: { marginTop: G.m16, gap: G.m4 },
  inset: { paddingHorizontal: G.gutter },
  strip: { paddingHorizontal: G.gutter },
  line: { minHeight: P.upcomingTall },
  item: { minHeight: SIZE.target },
  stems: { height: P.upcomingStem, justifyContent: 'flex-end', paddingBottom: G.m4 },
  off: { position: 'absolute' },
  mark: { position: 'absolute', left: 0, top: 0 },
  read: { paddingHorizontal: G.gutter, gap: G.m2 },
});
