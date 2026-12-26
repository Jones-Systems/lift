import { Fragment, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import type { Profile } from '../contract';
import { dayNames, experience, goals, optionTitle } from '../intake/model';
import type { EditTarget } from '../intake/Preview';
import { Button, p, Txt, useLarge } from './kit';
import type { PaceMove } from './model';
import { Tap } from './motion';
import { avoidNames } from './setupBody';
import { kitNames } from './setupKit';
import { Room, sizeWords, type Setup } from './setupParts';
import { DayPath, pathHigh } from './setupWeek';
import { u } from './setup.tokens';

type Part = { step: EditTarget; label: string; text: string };
const lower = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);
/** The word before an aim, so the sentence reads the way a person would say it. */
const want: Record<Profile['goal'], string> = { everyday: 'You want', balance: 'You want', strength: 'You want to', consistency: 'You want to' };

/** The first exercise and the name of the workout, side by side. On a short page only the name is left. */
function Hero({ move, room, children }: { move: PaceMove; room: number; children: ReactNode }) {
  return (
    <View style={s.hero}>
      {room >= u.plan.art && (
        <View style={[s.sun, { width: room, height: room, borderRadius: room }]}>
          <PlannedGrip move={move}><PaperFigure decorative movement={move.movement} size={room * 0.92} state="demo" /></PlannedGrip>
        </View>
      )}
      <View style={s.shrink}>{children}</View>
    </View>
  );
}

/**
 * The whole plan as one picture and one sentence. The path shows the days, and every coloured part of the sentence
 * opens its own question.
 */
export function PlanPicture({ profile, plan, today, edit, openBody, openAccount }: Setup & { openBody(): void; openAccount(): void }) {
  const { equipment, unit, minutes, avoid } = profile;
  // Larger words take the height they need. Otherwise the picture fills whatever the sentence leaves.
  const large = useLarge();
  const screen = useWindowDimensions();
  const [wide, setWide] = useState(Math.min(screen.width, 440));
  const kit = equipment === 'bodyweight' ? kitNames.bodyweight : `${kitNames[equipment]} · ${unit}`;
  const name = profile.name.trim();
  const first = plan.moves[0];
  const part = ({ step, label, text }: Part, shown = lower(text)): ReactNode => (
    <Tap label={`Edit, ${label}, ${text}`} onPress={() => edit(step)} testID={`intake-edit-${step}`} give={0.94} style={s.touch}>
      <View style={s.part}><Txt role="lead">{shown}</Txt></View>
    </Tap>
  );
  // One clause on each line, so the plan reads like something a person would say.
  const lines: ReactNode[][] = [
    [want[profile.goal], part({ step: 'goal', label: 'Focus', text: optionTitle(goals, profile.goal) })],
    ['in', part({ step: 'minutes', label: 'Per workout', text: `${minutes} min` }), 'workouts'],
    ['with', part({ step: 'equipment', label: 'Equipment', text: kit })],
    ['You’re', part({ step: 'experience', label: 'Experience', text: optionTitle(experience, profile.experience) })],
    [avoid === 'pause' ? 'And you’d like to' : 'Avoiding', part({ step: 'avoid', label: 'Work around', text: avoidNames[avoid] })],
    [name ? 'We call you' : 'You have', part({ step: 'name', label: 'Nickname', text: name || 'No nickname' }, name || undefined), name ? '' : 'yet'],
  ];
  const days = dayNames(profile.days, today);
  const picture = (width: number, height?: number) => (
    <Tap label={`Edit, Schedule, ${days}`} hint="Changes your workout days" onPress={() => edit('week')} testID="intake-edit-week" give={0.985} style={[s.picture, { height }]}>
      {first && <Hero move={first} room={height ? Math.min(u.plan.most, height - pathHigh(true) - p.space.m) : u.plan.art}>
        <Txt role="title">{plan.name}</Txt>
        <Txt role="detail" color={p.theme.muted}>{sizeWords(plan)}</Txt>
      </Hero>}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><DayPath profile={profile} today={today} width={width} small /></View>
    </Tap>
  );
  return (
    <>
      {large ? <View style={s.bleed} onLayout={event => setWide(event.nativeEvent.layout.width)}>{picture(wide)}</View>
        : <Room least={u.plan.least}>{({ width, height }) => picture(width, height)}</Room>}
      <View>
        {lines.map((line, i) => (
          <View key={i} style={s.line}>
            {line.map((piece, k) => typeof piece === 'string' ? !!piece && <Txt key={k} role="lead" color={p.theme.muted}>{piece}</Txt> : <Fragment key={k}>{piece}</Fragment>)}
          </View>
        ))}
      </View>
      <View style={s.extras}>
        <Button compact kind="plain" label="Explore measurements" onPress={openBody} testID="intake-open-body" style={s.extra} />
        <Button compact kind="plain" label="Account options" onPress={openAccount} testID="intake-open-account" style={s.extra} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  picture: { justifyContent: 'space-evenly', gap: p.space.s },
  bleed: { marginHorizontal: -p.space.l },
  hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: p.space.ml, paddingHorizontal: p.space.l },
  sun: { backgroundColor: p.color.sun, alignItems: 'center', justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: p.space.s },
  touch: { minHeight: p.size.touch, justifyContent: 'center', maxWidth: '100%' },
  part: { borderRadius: p.radius.pill, paddingHorizontal: p.space.ml - 2, paddingVertical: p.space.s - 1, backgroundColor: p.color.sunBed },
  extras: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  extra: { paddingHorizontal: 0 },
});
