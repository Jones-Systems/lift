import React, { useEffect, useRef } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';
import type { Journey } from '../model';
import type { Setup } from '../port';
import { count } from '../progress/records';
import { aims } from '../sample/routine';
import { reasonFor } from '../shared/reasons';
import { Bands } from './Bands';
import { Icon } from './Icon';
import { shownLoad } from '../weight';
import { Squeeze } from './motion';
import { Fields, Stage } from './Movement';
import { tiles } from './plan.tokens';
import { Choice } from './PlanMotion';
import { Tile } from './PlanPicture';
import { setupLook as look, shortScreen } from './setup.tokens';
import { color, motion, s, setupStyle as t } from './tokens';
import { Action, Brand, CircleButton, Page, pending, T, useLayout } from './ui';

const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const experience = {
  new: 'I’m new', returning: 'Getting back into it', regular: 'I train regularly', unsure: 'Not sure',
};
const equipment = { dumbbells: 'Dumbbells', bodyweight: 'Bodyweight' };
const units = { lb: 'Pounds (lb)', kg: 'Kilograms (kg)' };
const minutes = [5, 10, 20, 30] as const;
const dayList = (days: number[]) => days.map(n => names[n - 1].slice(0, 3)).join(', ');

type Step = 'schedule' | 'about' | 'review';
export type SetupState = {
  step: Step;
  practice?: { weight: number; reps: number };
  quick?: boolean;
};
type Props = { j: Journey; state: SetupState; setState: (next: SetupState) => void };

function Picker<V extends string | number>({ title, options, current, choose, words, chips, id }: {
  title: string;
  options: readonly V[];
  current: V;
  choose: (v: V) => void;
  words: (v: V) => string;
  chips?: boolean; id?: string;
}) {
  const { large } = useLayout();
  const wrap = chips || large;
  return <View style={t.block}>
    <T kind="label">{title}</T>
    <View style={wrap ? t.choicesWrap : t.choices} testID={id} accessibilityRole="radiogroup" accessibilityLabel={title}>
      {options.map(value => {
        const selected = value === current;
        return <Choice key={value} accessibilityRole="radio" accessibilityState={{ checked: selected, selected }} aria-checked={selected}
          onPress={() => choose(value)} style={[wrap ? t.chip : t.choice, selected && look.picked]}>
          <T kind="label" style={[s.centered, selected && s.white]}>{words(value)}</T>
        </Choice>;
      })}
    </View>
  </View>;
}

function Schedule({ j }: { j: Journey }) {
  const { width, large } = useLayout();
  const { height } = useWindowDimensions();
  const { setup, setSetup, preview } = j;
  const { days } = setup;
  // Seven days fit side by side only where each still gets a comfortable target.
  const wrap = large || width < 388;
  function toggle(day: number) {
    setSetup({ days: days.includes(day) ? days.filter(n => n !== day) : [...days, day].sort((a, b) => a - b) });
  }
  const first = j.data.sample?.firstVisit;
  return <>
    <View style={[s.top16, s.gap8]}>
      <T testID="heading" accessibilityRole="header" kind="page">{first ? 'Glad you’re here.' : 'What fits your week?'}</T>
      <T style={s.muted}>{first ? setup.minutes === 5 ? 'Short on time? Your next block starts with the exercises you’ve done least this week.' : 'Even a few minutes is a good place to start.' : 'Choose the days and time that work for you.'}</T>
    </View>
    <View style={[t.hero, (large || height < shortScreen) && look.artShort]} testID="bands"><Bands days={days.length} quiet={j.quiet} /></View>
    <View testID="preview" style={t.schedule} accessibilityLiveRegion="polite">
      <T kind="sub" style={s.centered}>{days.length ? `${preview.name} on ${dayList(days)}` : 'Pick your first day'}</T>
      <T kind="detail" style={[s.centered, s.muted]}>{count(preview.moves.length, 'exercise')} per workout · {setup.minutes * days.length} min a week</T>
    </View>
    <View style={t.block}>
      <T kind="label">Your week · {count(days.length, 'training day')}</T>
      <View testID="days" style={wrap ? t.choicesWrap : t.choices}>
        {names.map((name, i) => {
          const selected = days.includes(i + 1);
          return <Choice key={name} accessibilityRole="checkbox" accessibilityLabel={name}
            accessibilityValue={{ text: selected ? setup.minutes + ' minutes' : 'Rest day' }}
            accessibilityState={{ checked: selected }} aria-checked={selected} onPress={() => toggle(i + 1)}
            style={[wrap ? t.chip : t.choice, !wrap && t.weekday, selected && look.picked]}>
            <T kind={wrap ? 'label' : 'small'} style={selected && s.white}>{name.slice(0, 3)}</T>
          </Choice>;
        })}
      </View>
      {/* Each training day's session length, aligned under its day; the checkboxes already announce it. */}
      {!wrap && <View style={t.dayTimes} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        {names.map((name, i) => <T key={name} kind="caption" style={[s.centered, t.dayTime, look.dayTime, s.accent]}>
          {days.includes(i + 1) ? setup.minutes + ' min' : ''}
        </T>)}
      </View>}
    </View>
    <Picker title="Time per workout" id="minutes" options={minutes} current={setup.minutes}
      words={n => n + ' min'} choose={minutes => setSetup({ minutes })} />
  </>;
}

function About({ j }: { j: Journey }) {
  const { setup, setSetup } = j;
  return <>
    <T testID="heading" accessibilityRole="header" kind="page" style={s.top16}>Make it yours.</T>
    <T style={[s.muted, s.top8]}>You can change any of these later.</T>
    <Picker title="What equipment do you have?" options={Object.keys(equipment) as Setup['gear'][]} current={setup.gear}
      words={v => equipment[v]} choose={gear => setSetup({ gear })} />
    <Picker title="What matters most to you?" options={Object.keys(aims) as Setup['aim'][]} current={setup.aim}
      words={v => aims[v]} choose={aim => setSetup({ aim })} chips />
    <View style={[s.gap8, s.top12]} accessibilityLiveRegion="polite">
      <T kind="label" style={s.accent}>{reasonFor(setup).title}</T>
      <T kind="detail" style={s.muted}>{reasonFor(setup).line}</T>
    </View>
    <Picker title="How often do you train?" options={Object.keys(experience) as Setup['experience'][]} current={setup.experience}
      words={v => experience[v]} choose={experience => setSetup({ experience })} chips />
    <Picker title="Weight units" options={Object.keys(units) as Setup['unit'][]} current={setup.unit}
      words={v => units[v]} choose={unit => setSetup({ unit })} />
  </>;
}

function PlanPreview({ j }: { j: Journey }) {
  const { preview, setup } = j;
  return <>
    <View style={[s.top12, s.gap8]}>
      <T kind="page" testID="heading" accessibilityRole="header">Your week is ready.</T>
      <T kind="label">{dayList(setup.days)} · {setup.minutes} min each</T>
      <T kind="detail" style={s.muted}>{aims[setup.aim]} · {equipment[setup.gear]} · {setup.unit}</T>
      {!!preview.note && <T style={s.muted}>{preview.note}</T>}
    </View>
    <T kind="sub" style={s.top20}>{preview.name}</T>
    {preview.moves.map((move, index) =>
      <Squeeze key={move.key} accessibilityRole="button" accessibilityHint="Opens the exercise guide."
        onPress={() => j.go('guide', { guide: move })} style={look.row}>
        <Tile guide={move} tint={tiles[index % tiles.length]} />
        <View style={s.fill}>
          <T kind="label">{move.name}</T>
          <T kind="detail" style={s.muted}>{count(move.sets, 'set')}{move.reps != null ? ` × ${move.reps}` : ''} · {move.loadLabel}</T>
        </View>
        <Icon name="next" tint={color.muted} size={20} />
      </Squeeze>)}
    <T style={[s.top12, s.muted]} kind="detail">Adjust the numbers as you go. Only sets you log count toward your workout.</T>
  </>;
}

function Practice({ j, state, setState }: Props) {
  const draft = state.practice!;
  const finish = () => setState({ ...state, practice: undefined });
  const move = j.preview.moves[0];
  return <Page id="tempo-practice">
    <View style={s.header}>
      <CircleButton icon="back" label="Back to setup" onPress={finish} />
      <Brand />
    </View>
    <View style={t.practice}>
      <View style={t.practiceFlag}><T kind="small" style={s.accent}>Practice · nothing saved</T></View>
      <T kind="title" accessibilityRole="header">{move.name}</T>
      <T style={s.muted}>Tap a number to change it.</T>
    </View>
    <Stage j={j} move={move} cue={move.cues[0]} />
    <View style={[s.line, s.top12]}>
      <Fields move={move} unit={j.setup.unit} weight={draft.weight} reps={draft.reps}
        changeLoad={weight => setState({ ...state, practice: { ...draft, weight } })}
        changeReps={reps => setState({ ...state, practice: { ...draft, reps } })} />
    </View>
    <Action label="Finish practice" testID="primary" onPress={finish} />
  </Page>;
}

/** Setup progress; the current step fills as it opens. */
function Rail({ step, quiet }: { step: 1 | 2 | 3; quiet: boolean }) {
  const fill = useRef(new Animated.Value(quiet ? 1 : 0)).current;
  useEffect(() => {
    if (quiet) { fill.setValue(1); return; }
    const run = Animated.timing(fill, { toValue: 1, duration: motion.sheet, easing: Easing.bezier(...motion.ease),
      useNativeDriver: false, isInteraction: false });
    run.start();
    return () => run.stop();
  }, [fill, quiet]);
  const width = fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return <View style={t.rail} accessible accessibilityRole="progressbar" accessibilityLabel="Setup progress"
    accessibilityValue={{ min: 1, max: 3, now: step, text: 'Step ' + step + ' of 3' }}>
    {([1, 2, 3] as const).map(n => <View key={n} style={t.railStep}>
      {n < step && <View style={t.railOn} />}
      {n === step && <Animated.View style={[t.railOn, { width }]} />}
    </View>)}
  </View>;
}

export function SetupScreen(props: Props) {
  const { j, state, setState } = props;
  const { step, quick } = state;
  const { setup, data } = j;
  const { large, width } = useLayout();
  const first = data.sample?.firstVisit;
  if (state.practice) return <Practice {...props} />;
  function practice() {
    const move = j.preview.moves[0];
    const weight = shownLoad(move.kg ?? 0, setup.unit);
    setState({ ...state, practice: { weight, reps: move.reps ?? setup.practiceReps } });
  }
  const issue = pending(data) ?? (!setup.days.length ? 'Choose at least one training day.' : undefined);
  const reviewing = step === 'review';
  const schedule = step === 'schedule';
  const back = () => {
    if (schedule) j.back();
    else setState({ step: reviewing && !quick ? 'about' : 'schedule' });
  };
  const next = () => setState({ step: schedule ? 'about' : 'review' });
  const saveIssue = issue ?? (data.paused || data.active ? 'Finish your current workout before changing plans.' : undefined);
  const primary = reviewing
    ? <Action label="Start now" testID="primary" icon="play" onPress={() => j.acceptSetup(true)} reason={saveIssue} style={!large && look.half} />
    : <Action label={schedule ? 'Continue' : 'Preview plan'} testID="primary" onPress={next} reason={issue} />;
  const save = reviewing && <Action label="Save plan" kind="secondary" onPress={() => j.acceptSetup()} reason={saveIssue} style={!large && look.half} />;
  return <Page key={step} id={'tempo-' + step} footer={<View style={[look.end, !!save && !large && s.pair]}>{!large && save}{primary}{large && save}</View>}>
    <View style={[s.header, s.wrap]}>
      {(!schedule || !first) && <CircleButton icon={schedule ? 'close' : 'back'} label={schedule ? 'Cancel setup' : 'Back'} onPress={back} />}
      <Brand />
      {schedule && first ? <Action kind="link" label="Quick plan" hint="Review the plan with the current choices."
        reason={issue} onPress={() => setState({ step: 'review', quick: true })} />
        : reviewing && quick ? <Action kind="link" label="Customize" onPress={() => setState({ step: 'about' })} />
          : <T kind="small" style={s.muted}>{schedule ? '1' : reviewing ? '3' : '2'} of 3</T>}
    </View>
    <Rail step={schedule ? 1 : reviewing ? 3 : 2} quiet={j.quiet} />
    {schedule ? <Schedule j={j} /> : reviewing ? <PlanPreview j={j} /> : <About j={j} />}
    <View style={look.more}>
      <View style={large || width < 350 ? s.stack : s.pair}>
        <Action kind="link" label="Why this plan?" style={!large && width >= 350 && s.expand} onPress={() => j.go('evidence', { origin: 'setup' })} />
        {!!j.preview.moves.length && <Action kind="link" label="Try a set" style={!large && width >= 350 && s.expand} onPress={practice} />}
      </View>
      {first && schedule && j.compare && <Action label="Back to comparison" kind="link" icon="back" onPress={j.compare} />}
    </View>
  </Page>;
}
