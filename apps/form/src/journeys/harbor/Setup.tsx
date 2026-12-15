import React, { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { kgFromDisplay } from '../../features/training/model';
import { dayText } from '../dates';
import type { Journey } from '../model';
import type { Setup as Draft } from '../port';
import { aims, rationale } from '../sample/routine';
import { reasonFor } from '../shared/reasons';
import { displayNumber } from '../wheel/model';
import { Brand, Button, Copy, Footer, Round, Row, Scroll, Symbol, useHarbor, waitReason } from './controls';
import { shownLoad } from '../weight';
import { Constraints, Fields, target } from './Fields';
import { Hero, Stage } from './Scenery';
import { Tide } from './Tide';
import { useDemo } from '../shared/demo';
import { dateToday, Facts } from './Today';
import { color, s, size } from './tokens';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const durations = [5, 10, 20, 30] as const;
const gear = { dumbbells: 'Dumbbells', bodyweight: 'Bodyweight' };
const experience = {
  new: 'I’m new to this', returning: 'Getting back into it', regular: 'I train regularly', unsure: 'I’m not sure',
};
const titles = {
  aim: 'What matters to you?', gear: 'What’s within reach?', days: 'Which days work?',
  experience: 'Where are you starting?', unit: 'Pounds or kilograms?', minutes: 'How much time?',
};
type Field = keyof typeof titles;
type StageCode = Field | 'review' | 'practice' | 'practice-review';
const open = (j: Journey, date: StageCode) => j.go('setup', { date });
const dayList = (days: number[]) => days.map(d => weekdays[d - 1].slice(0, 3)).join(', ');

function Estimate({ draft, detailed }: { draft: Draft; detailed?: boolean }) {
  const { days, minutes } = draft;
  return <View style={s.estimate} accessibilityLiveRegion="polite">
    <Copy face="label">{minutes} min × {days.length} {days.length === 1 ? 'day' : 'days'} = {minutes * days.length} planned minutes</Copy>
    <Copy face="small" style={s.muted}>{detailed
      ? days.map(day => weekdays[day - 1].slice(0, 3) + ' ' + minutes + ' min').join('  ·  ')
      : 'A weekly estimate. You can change any day.'}</Copy>
  </View>;
}

function Durations({ draft, update, all }: { draft: Draft; update(change: Partial<Draft>): void; all?: boolean }) {
  const { large, contentWidth } = useHarbor();
  const choices = all ? durations : durations.filter(t => t === 5 || t === 20 || t === draft.minutes);
  const stacked = large || contentWidth < size.compact && choices.length > 2;
  return <View style={stacked ? s.stack : s.line} accessibilityRole="radiogroup" accessibilityLabel="Time per workout">
    {choices.map(minutes => {
      const selected = minutes === draft.minutes;
      return <Pressable key={minutes} accessibilityRole="radio" accessibilityLabel={minutes + ' min'}
        accessibilityState={{ checked: selected }} onPress={() => {
          if (!selected) { haptic('selection'); update({ minutes }); }
        }} style={({ pressed }) => [s.option, !stacked && s.choice, selected && s.chosen, pressed && s.press]}>
        {selected && !all && <Symbol name="check" width={size.small} tint={color.action} />}
        <Copy face="label" style={[s.center, selected && s.actionText]}>{minutes} min</Copy>
      </Pressable>;
    })}
  </View>;
}

function PlanChoices({ j, review }: { j: Journey; review?: boolean }) {
  const { setup } = j;
  return <View>
    {review && <Row icon="time" label="Time per workout" value={setup.minutes + ' min'} onPress={() => open(j, 'minutes')} />}
    <Row icon="plan" label="Days" value={dayList(setup.days)} onPress={() => open(j, 'days')} />
    <Row icon="today" label="Goal" value={aims[setup.aim]} onPress={() => open(j, 'aim')} />
    <Row icon={setup.gear === 'dumbbells' ? 'weight' : 'body'} label="Equipment" value={gear[setup.gear]}
      onPress={() => open(j, 'gear')} />
    <Row icon="progress" label="Experience" value={experience[setup.experience]} onPress={() => open(j, 'experience')} />
    <Row icon="cues" label="Weight unit" value={setup.unit} onPress={() => open(j, 'unit')} />
    <Row icon="info" label="Why this plan?" onPress={() => j.go('evidence', { origin: 'setup' })} />
  </View>;
}

function Intro({ j }: { j: Journey }) {
  const { setup, data } = j;
  const first = data.sample?.firstVisit;
  return <>
    <Scroll testID="harbor-setup">
      <Hero testID="setup" heading={'What fits\ntoday?'} quiet={j.quiet} header={<>
        {!first && <Round label="Back" icon="back" onPress={j.back} />}
        <View style={s.fill}>
          <Brand><Copy face="detail" style={s.muted}>{dayText(dateToday(j))}</Copy></Brand>
        </View>
        {first && j.compare && <Round label="Return to comparison" icon="close" onPress={j.compare} />}
      </>}>
        <View style={s.group}>
          <View style={s.stack}>
            <View style={s.between}>
              <Copy face="large" accessibilityRole="header">Time per workout</Copy>
              <Button kind="link" label="More times" onPress={() => open(j, 'minutes')} />
            </View>
            <Durations draft={setup} update={j.setSetup} />
          </View>
          <Tide j={j} interactive />
          <Pressable onPress={() => j.go('evidence', { origin: 'setup' })}
            accessibilityRole="button" accessibilityLabel="How your week adds up" accessibilityHint="See the research and try five-minute blocks."
            style={({ pressed }) => [s.estimate, s.line, pressed && s.press]}>
            <View style={[s.fill, s.compactStack]}>
              <Copy face="label" accessibilityLiveRegion="polite">{setup.minutes} min × {setup.days.length} {setup.days.length === 1 ? 'day' : 'days'} = {setup.minutes * setup.days.length} planned minutes</Copy>
              <Copy face="small" style={s.actionText}>{reasonFor(setup).title}</Copy>
            </View>
            <Symbol name="info" width={size.small} tint={color.action} />
          </Pressable>
          <PlanChoices j={j} />
        </View>
      </Hero>
    </Scroll>
    <Footer>
      <Button kind="link" icon="play" label="Try a practice set" onPress={() => open(j, 'practice')} />
      <Button label="Preview my plan" onPress={() => open(j, 'review')} />
    </Footer>
  </>;
}

type PanelProps = { j: Journey; title: string; children: ReactNode; footer: ReactNode; right?: ReactNode };
function Panel({ j, title, children, footer, right }: PanelProps) {
  return <>
    <Scroll safe testID={'harbor-setup-' + j.route.date}>
      <View style={[s.inset, s.group]}>
        <View style={s.topBar}>
          <Round label="Back" icon="back" onPress={j.back} />
          <View style={s.fill}><Brand /></View>
          {right}
        </View>
        <Copy face="title" accessibilityRole="header">{title}</Copy>
      </View>
      {children}
    </Scroll>
    <Footer>{footer}</Footer>
  </>;
}

function Choice({ label, detail, selected, onPress, multiple }: {
  label: string; detail?: string; selected: boolean; onPress(): void; multiple?: boolean;
}) {
  return <Pressable accessibilityRole={multiple ? 'checkbox' : 'radio'} accessibilityLabel={label} accessibilityHint={detail}
    accessibilityState={{ checked: selected }} onPress={() => {
      if (multiple || !selected) { haptic('selection'); onPress(); }
    }} style={({ pressed }) => [s.choiceRow, pressed && s.press]}>
    <View style={[s.fill, s.compactStack]}>
      <Copy face="label">{label}</Copy>
      {detail ? <Copy face="small" style={s.muted}>{detail}</Copy> : null}
    </View>
    <View style={[s.radio, selected && s.dayOn]}>
      {selected && <Symbol name="check" width={size.small} tint={color.white} />}
    </View>
  </Pressable>;
}

function Edit({ j, field }: { j: Journey; field: Field }) {
  const [draft, setDraft] = useState(j.setup);
  const update = (patch: Partial<Draft>) => setDraft(current => ({ ...current, ...patch }));
  function choices<K extends 'aim' | 'gear' | 'experience' | 'unit'>(key: K, labels: Record<Draft[K], string>,
    details?: Partial<Record<Draft[K], string>>) {
    return <View accessibilityRole="radiogroup" accessibilityLabel={titles[key]}>
      {(Object.keys(labels) as Draft[K][]).map(value => <Choice key={value} label={labels[value]}
        detail={details?.[value]} selected={draft[key] === value} onPress={() => update({ [key]: value })} />)}
    </View>;
  }
  const { days } = draft;
  return <Panel j={j} title={titles[field]} footer={<>
    <Button kind="link" label="Cancel" onPress={j.back} />
    <Button label="Save" reason={!days.length ? 'Choose at least one day.' : undefined}
      onPress={() => { j.setSetup({ [field]: draft[field] }); j.back(); }} />
  </>}>
    <View style={[s.inset, s.group, s.block]}>
      {field === 'aim' && choices('aim', aims, rationale)}
      {field === 'gear' && choices('gear', gear, {
        dumbbells: 'The opening squat uses one weight. Rows also use a bench for support.',
        bodyweight: 'No weights needed. Make room by a wall and on the floor.',
      })}
      {field === 'experience' && choices('experience', experience, {
        new: 'Start with fewer reps on most movements.', returning: 'Review your starting numbers before you train.',
        regular: 'Compare each set with your targets.', unsure: 'Keep the example targets for now.',
      })}
      {field === 'unit' && <>
        <Copy style={s.muted}>Choose the unit printed on your weights.</Copy>
        {choices('unit', { lb: 'Pounds (lb)', kg: 'Kilograms (kg)' })}
      </>}
      {field === 'minutes' && <>
        <Copy style={s.muted}>This sets the time for each day in your plan.</Copy>
        <Durations draft={draft} update={update} all />
        <Estimate draft={draft} detailed />
      </>}
      {field === 'days' && <>
        <Estimate draft={draft} />
        <View>{weekdays.map((name, index) => {
          const day = index + 1, selected = days.includes(day);
          return <Choice label={name} key={name} selected={selected} multiple onPress={() => update({
            days: selected ? days.filter(n => n !== day) : [...days, day].sort((a, b) => a - b),
          })} />;
        })}</View>
      </>}
    </View>
  </Panel>;
}

function Practice({ j, fromReview }: { j: Journey; fromReview: boolean }) {
  const { setup, preview } = j;
  const move = preview.moves[0];
  const originalLoad = shownLoad(setup.practiceKg, setup.unit);
  const [load, setLoad] = useState(originalLoad);
  const [reps, setReps] = useState(move.reps ?? setup.practiceReps);
  const [tried, setTried] = useState(false);
  const demo = useDemo(j.quiet);
  const review = () => fromReview ? j.back() : open(j, 'review');
  const weighted = move.kind === 'weighted';
  return <Panel j={j} title="Practice"
    footer={tried ? <>
      {weighted && <Button kind="link" label="Use these targets" onPress={() => {
        j.setSetup({ practiceReps: reps, practiceKg: load === originalLoad ? setup.practiceKg : kgFromDisplay(load, setup.unit) });
        review();
      }} />}
      <Button label="Continue" onPress={review} />
    </> : <>
      <Button label="Skip practice" kind="link" onPress={review} />
      <Button label="Try this set" icon="check" onPress={() => { setTried(true); haptic('light'); }} />
    </>}>
    <View style={[s.inset, s.stack, s.after]}>
      <Copy face="label">{move.name}</Copy>
      <Copy style={s.muted}>{tried ? 'This practice set stays out of your history.' : 'Try the controls. Nothing here counts toward your week.'}</Copy>
    </View>
    <Stage move={move} demo={demo} compact />
    <View style={[s.inset, s.after]}>
      {tried ? <View style={s.group}>
        <View style={s.practiced} accessibilityLiveRegion="polite">
          <View style={s.practicedMark}><Symbol name="check" width={size.small} tint={color.white} /></View>
          <View style={[s.fill, s.compactStack]}>
            <Copy face="label">Practice set complete</Copy>
            <Copy face="large">{reps} {reps === 1 ? 'rep' : 'reps'}{weighted ? ' · ' + displayNumber(load) + ' ' + setup.unit : ''}</Copy>
          </View>
        </View>
        <Button label="Try again" icon="undo" kind="secondary" onPress={() => setTried(false)} />
        {weighted && <Copy face="small" style={s.muted}>Use these targets to change your squat reps and the starting weight for all weighted movements. Continue keeps your plan as it is.</Copy>}
      </View> : <>
        <Copy>{move.cues[0]}</Copy>
        <Fields move={move} unit={setup.unit} load={load} reps={reps} changeLoad={setLoad} changeReps={setReps} />
        <Constraints move={move} />
        <Copy face="small" style={[s.block, s.muted]}>Tap a number to spin the wheel or enter an exact value.</Copy>
      </>}
    </View>
  </Panel>;
}

function Review({ j }: { j: Journey }) {
  const { setup, preview, data } = j;
  const changedDays = data.sample && data.sample.setup.days.join() !== setup.days.join();
  const reason = waitReason(j) ?? (data.active || data.paused ? 'Finish your current workout before changing plans.' : undefined);
  return <Panel j={j} title={preview.name} footer={<>
    <Button kind="link" label="Use this plan" onPress={() => j.acceptSetup()} reason={reason} />
    <Button label="Start now" icon="play" onPress={() => j.acceptSetup(true)} reason={reason} />
  </>}>
    <View style={[s.inset, s.group]}>
      <Facts plan={preview} />
      <Tide j={j} />
      <Estimate draft={setup} />
      <Copy>{preview.note ?? rationale[setup.aim]}</Copy>
      <View>
        <Copy face="large" accessibilityRole="header">Your workout</Copy>
        {preview.moves.map((move, i) => <Pressable key={move.key} accessibilityRole="button"
          accessibilityHint="Open the movement guide." onPress={() => j.go('guide', { guide: move })}
          style={({ pressed }) => [s.item, s.boundary, pressed && s.press]}>
          <View style={s.index}><Copy face="detail">{i + 1}</Copy></View>
          <View style={[s.fill, s.compactStack]}>
            <Copy face="label">{move.name}</Copy>
            <Copy face="small" style={s.muted}>{move.sets} × {target(move, setup.unit)}</Copy>
            <Copy face="small" style={s.muted}>{move.equipment}{move.loadLabel === 'Each dumbbell' ? ' · weight per dumbbell' : ''}</Copy>
          </View>
          <Symbol name="next" width={size.small} tint={color.muted} />
        </Pressable>)}
      </View>
      <Button kind="secondary" label="Try a practice set" icon="play" onPress={() => open(j, 'practice-review')} />
      <PlanChoices j={j} review />
      {changedDays && !!data.schedule?.value?.changes.length &&
        <Copy face="small">Changing your days replaces individual schedule changes. Your workout history stays the same.</Copy>}
      {data.sample?.undoToday && <Copy face="small">Using this plan replaces today’s changes.</Copy>}
      <Copy face="small" style={s.muted}>Start now applies this plan and opens the workout. Use this plan takes you to Today.</Copy>
    </View>
  </Panel>;
}

export function Setup({ j }: { j: Journey }) {
  const stage = j.route.date;
  if (stage === 'review') return <Review j={j} />;
  if (stage === 'practice' || stage === 'practice-review') return <Practice j={j} fromReview={stage === 'practice-review'} />;
  if (stage && Object.hasOwn(titles, stage)) return <Edit key={stage} field={stage as Field} j={j} />;
  return <Intro j={j} />;
}
