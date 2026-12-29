import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import type { Profile } from '../contract';
import { dayNames, experience, goals, optionTitle } from '../intake/model';
import { Button, p, Txt, useLarge } from './kit';
import { moveWords, plural, type PacePlan } from './model';
import { Stride, Tap } from './motion';
import { avoidNames, avoidOptions } from './setupBody';
import { startDetails } from './setupGoal';
import { kitNames, kitOptions, UnitSwitch } from './setupKit';
import { lengthOptions } from './setupMinutes';
import { NameInput } from './setupName';
import { Answers, Fresh, listWords, Reveal, Segments, sizeWords, type Setup } from './setupParts';
import { DayRow } from './setupWeek';
import { u } from './setup.tokens';
import { MovePicture } from './setupMoves';

const lower = (words: string[]) => listWords(words.map(word => word.toLowerCase()));

const sentence = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** What one changed answer did to the workout, in a sentence or two. */
export function changeWords(was: { profile: Profile; plan: PacePlan }, now: { profile: Profile; plan: PacePlan }): string {
  const { plan } = now;
  if (now.profile.avoid === 'pause') return 'Training is paused. Your week stays as it is.';
  if (!was.plan.total) return `${plan.name} is ready again.`;
  const added = plan.moves.filter(move => !was.plan.moves.some(old => old.id === move.id)).map(move => move.name);
  const gone = was.plan.moves.filter(move => !plan.moves.some(next => next.id === move.id)).map(move => move.name);
  const words: string[] = [];
  if (added.length && gone.length) words.push(`${sentence(lower(added))} ${added.length === 1 ? 'takes' : 'take'} the place of ${lower(gone)}.`);
  else if (added.length) words.push(`Adds ${lower(added)}.`);
  else if (gone.length) words.push(`Leaves out ${lower(gone)}.`);
  if (was.plan.total !== plan.total) words.push(`${was.plan.total} sets become ${plan.total}.`);
  if (was.profile.unit !== now.profile.unit) words.push(`Weights are now in ${now.profile.unit === 'kg' ? 'kilograms' : 'pounds'}.`);
  if (words.length) return words.join(' ');
  const [before, after] = [was.plan.moves[0], plan.moves[0]].map(move => move && moveWords(move, now.profile.unit));
  if (after && before !== after) return `${plan.moves[0].name} is now ${after}.`;
  return was.plan.name === plan.name ? 'Your exercises stay the same.' : `${plan.name}, with the same exercises.`;
}

type Part = 'goal' | 'minutes' | 'equipment' | 'experience' | 'avoid' | 'name';

/**
 * The whole plan on one page: what it is, which days, and every answer behind it. Tapping an answer opens its choices
 * right there, says what a new choice changed, and can take it back.
 */
export function PlanReview(setup: Setup & { openBody(): void; openAccount(): void }) {
  const { profile, plan, today, update, edit, openBody, openAccount } = setup;
  const { equipment, unit, minutes, avoid } = profile;
  const large = useLarge();
  const [open, setOpen] = useState<Part>();
  const [was, setWas] = useState<{ profile: Profile; plan: PacePlan }>();
  const name = profile.name.trim();
  const change = (changes: Partial<Profile>) => { setWas({ profile, plan }); update(changes); };
  const toggle = (part: Part) => { setWas(undefined); setOpen(open === part ? undefined : part); };
  const days = dayNames(profile.days, today);

  const parts: [Part, string, string][] = [
    ['goal', 'Focus', optionTitle(goals, profile.goal)], ['minutes', 'Per workout', `${minutes} min`],
    ['equipment', 'Equipment', equipment === 'bodyweight' ? kitNames.bodyweight : `${kitNames[equipment]} · ${unit}`], ['experience', 'Experience', optionTitle(experience, profile.experience)],
    ['avoid', 'Work around', avoidNames[avoid]], ['name', 'Nickname', name || 'No nickname'],
  ];
  const rows = large ? parts.map(part => [part]) : [parts.slice(0, 2), parts.slice(2, 4), parts.slice(4)];
  const choices: Record<Part, () => ReactNode> = {
    goal: () => <Answers label="Focus" id="goal" value={profile.goal} choose={goal => change({ goal })} options={goals.map(({ value, title }) => ({ value, title }))} least={p.size.touch} />,
    minutes: () => <Segments label="Time per workout" id="minutes" options={lengthOptions} value={minutes} choose={value => change({ minutes: value })} />,
    equipment: () => <>
      <Answers label="Equipment" id="equipment" value={equipment} choose={value => change({ equipment: value })} options={kitOptions} />
      {equipment !== 'bodyweight' && <UnitSwitch unit={unit} change={value => change({ unit: value })} />}
    </>,
    experience: () => <Answers label="Experience" id="experience" value={profile.experience} choose={value => change({ experience: value })}
      options={experience.map(({ value, title }) => ({ value, title, detail: startDetails[value], spoken: `${title}, ${startDetails[value]}` }))} />,
    avoid: () => <Answers label="Work around" id="avoid" value={avoid} choose={value => change({ avoid: value })} options={avoidOptions} least={p.size.touch} />,
    name: () => <NameInput name={profile.name} change={next => update({ name: next })} next={() => { update({ name: profile.name.trim() }); setOpen(undefined); }} />,
  };

  return (
    <>
      <View style={s.plan}>
        <Fresh on={plan.name}><Txt role="title">{plan.name}</Txt></Fresh>
        {!!plan.total && <>
          <Fresh on={`${plan.minutes} ${plan.total}`} style={s.facts}><Txt role="detail" color={p.theme.muted}>{`About ${plan.minutes} min`}</Txt><Txt role="detail" color={p.theme.muted}>{sizeWords(plan)}</Txt></Fresh>
          <View style={s.thumbs} accessible accessibilityLabel={listWords(plan.moves.map(move => move.name))}>
            {plan.moves.map(move => (
              <View key={move.id} style={s.thumb}>
                <Stride from="below" far={8}><MovePicture move={move} size={u.plan.thumb} /></Stride>
              </View>
            ))}
          </View>
        </>}
      </View>
      <Tap label={`Edit, Schedule, ${days}`} hint="Changes your workout days" onPress={() => edit('week')} testID="intake-edit-week" give={0.985} style={s.week}>
        <View style={[s.weekHead, large && s.wrap]}>
          <Txt role="strong" style={large ? s.whole : s.fill}>{`${plural(profile.days.length, 'day')} a week`}</Txt>
          <Txt role="detail" color={p.theme.accent}>Change days</Txt>
          <Icon name="chevron-right" size={p.size.iconS} color={p.theme.accent} />
        </View>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><DayRow profile={profile} today={today} /></View>
      </Tap>
      <View style={s.grid}>
        {rows.map((row, i) => (
          <View key={i}>
            <View style={s.row}>
              {row.map(([part, label, text]) => (
                <Tap key={part} label={`Edit, ${label}, ${text}`} state={{ expanded: open === part }} feel="selection" onPress={() => toggle(part)} testID={`intake-edit-${part}`} give={0.97}
                  style={[s.cell, open === part && s.on]}>
                  <View style={s.fill}>
                    <Txt role="small" color={p.theme.muted}>{label}</Txt>
                    <Fresh on={text}><Txt role="strong">{part === 'name' && !name ? 'None' : text.replace(' · ', ', ')}</Txt></Fresh>
                  </View>
                  <Icon name={open === part ? 'chevron-up' : 'chevron-down'} size={p.size.iconS} color={p.theme.accent} />
                </Tap>
              ))}
            </View>
            {row.map(([part]) => part === open && (
              <Stride key={part} from="below" far={12}>
                <Reveal style={s.panel}>
                  {choices[part]()}
                  {was && part !== 'name' && (
                    <View style={[s.changed, large && s.stack]}>
                      <View style={!large && s.fill}><Txt role="detail" live>{changeWords(was, { profile, plan })}</Txt></View>
                      <Button compact kind="plain" icon="undo-2" label="Undo" onPress={() => { update(was.profile); setWas(undefined); }} testID="intake-undo" style={s.undo} />
                    </View>
                  )}
                </Reveal>
              </Stride>
            ))}
          </View>
        ))}
      </View>
      <View style={s.extras}>
        <Button compact kind="plain" label="Explore measurements" text="Measurements" onPress={openBody} testID="intake-open-body" style={s.extra} />
        <Button compact kind="plain" label="Account options" text="Account" onPress={openAccount} testID="intake-open-account" style={s.extra} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  plan: { gap: p.space.xxs },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.m },
  thumbs: { flexDirection: 'row', gap: p.space.s, marginLeft: -p.space.xs, paddingTop: p.space.xs },
  thumb: { flexShrink: 1 },
  week: { backgroundColor: p.theme.soft, borderRadius: p.radius.l, paddingHorizontal: p.space.xs, paddingVertical: p.space.s },
  weekHead: { flexDirection: 'row', alignItems: 'center', gap: p.space.xxs, paddingHorizontal: p.space.m, minHeight: p.space.xxl },
  wrap: { flexWrap: 'wrap' },
  whole: { width: '100%' },
  grid: { backgroundColor: p.theme.soft, borderRadius: p.radius.l, padding: p.space.xs },
  row: { flexDirection: 'row' },
  cell: { flex: 1, minHeight: u.plan.cell, flexDirection: 'row', alignItems: 'center', gap: p.space.xs, paddingHorizontal: p.space.m, paddingVertical: p.space.xs, borderRadius: p.radius.l - p.space.xs },
  on: { backgroundColor: p.theme.card },
  panel: { paddingVertical: p.space.s, paddingHorizontal: p.space.xs, gap: p.space.s },
  changed: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, paddingLeft: p.space.s, minHeight: p.size.touch },
  stack: { flexDirection: 'column', alignItems: 'flex-start' },
  undo: { paddingHorizontal: p.space.s },
  extras: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  extra: { paddingHorizontal: 0 },
});
