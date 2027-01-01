// Welcome, what you want, how much you have trained, and your age and weight.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Hill } from '../../variants/d/ui';
import { movementById } from '../../discover/data/movements';
import { figureCredit, Person } from './figure';
import { useFlow } from './flow';
import { z } from './look.tokens';
import { AGES, ageBand, EXPERIENCES, GOALS, goalOf, HEALTH_SAMPLE, KG, showWeight, toggle, WEIGHT_RANGE, type GoalId } from './model';
import { Ask, Chip, Frame, Link, Mic, Push, Tick, Txt, useCalm, useRoomy } from './parts';
import { Nudge, Ruler } from './Ruler';

/** Goes round a list by itself. Stands still when less motion is asked for. */
function useTurns(length: number, ms: number, on = true): [number, (i: number) => void] {
  const calm = useCalm(), [i, setI] = useState(0);
  useEffect(() => { if (calm || !on || length < 2) return undefined; const id = setInterval(() => setI((x) => x + 1), ms); return () => clearInterval(id); }, [calm, length, ms, on]);
  return [length ? i % length : 0, setI];
}

const SHOWN = ['goblet-squat', 'suitcase-carry', 'step-up', 'bent-over-row'] as const;
export function Welcome({ onAccount }: { onAccount?: () => void }) {
  const flow = useFlow(), roomy = useRoomy(), [i] = useTurns(SHOWN.length, 7000);
  const words = (
    <View style={[z.welcome, { paddingBottom: flow.bottom + 8 }]}>
      <Txt role={roomy ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header" testID="on6-title">Get stronger, with a plan that fits you</Txt>
      <Txt role="body">Tell us about your life, your body and what you have to train with. You’ll leave with your first workout, and a coach who changes the plan as you change.</Txt>
      <View style={z.ways}><Mic /><Txt role="body" style={[z.soft, z.shrink]}>Tap, type or talk. Every answer can be changed later.</Txt></View>
      <Push label="Let’s start" onPress={flow.next} testID="on6-next" />
      <Link label="I already have an account" onPress={onAccount} style={z.selfCentre} testID="on6-account" />
      <Txt role="tab" style={[z.soft, z.centre]}>{`3D body: ${figureCredit}`}</Txt>
    </View>
  );
  const stage = (
    <View style={z.stage}>
      <Person big move={SHOWN[i]} style={z.stagePic} testID="on6-person" />
      <Hill style={z.hill} />
      <View style={z.tag}><Txt role="bodyStrong" maxFontSizeMultiplier={1.4}>{movementById[SHOWN[i]].name}</Txt></View>
    </View>
  );
  return <View style={z.fill} testID="on6-page-welcome">{roomy ? <ScrollView>{stage}{words}</ScrollView> : <>{stage}{words}</>}</View>;
}

/** The list and the person are one picture: the person is doing the thing just chosen. */
export function Goals() {
  const { a, set } = useFlow(), roomy = useRoomy(), [last, setLast] = useState<GoalId | null>(null), pool = a.goals.length ? a.goals : GOALS.map((g) => g.id), [turn, setTurn] = useTurns(pool.length, 9000);
  const shown = last && a.goals.includes(last) ? last : pool[turn], goal = goalOf(shown);
  // A tap shows its movement at once; after a while the person goes on round everything chosen.
  useEffect(() => { if (!last) return undefined; const id = setTimeout(() => { setTurn(Math.max(0, a.goals.indexOf(last))); setLast(null); }, 9000); return () => clearTimeout(id); }, [last, a.goals, setTurn]);
  const press = (id: GoalId) => { set((x) => ({ goals: toggle(x.goals, id) })); setLast(a.goals.includes(id) ? null : id); };
  const rows = GOALS.map((g) => { const on = a.goals.includes(g.id); return (
    <Pressable key={g.id} testID={`on6-goal-${g.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => press(g.id)} style={({ pressed }) => [z.goal, on && z.chosen, pressed && z.pressed]}><Txt role="bodyStrong" style={z.fill}>{g.label}</Txt>{on ? <Tick on /> : null}</Pressable>
  ); });
  const note = a.goalNote ? <View style={z.note}><Txt role="bodyStrong">In your words</Txt><Txt role="body">{a.goalNote}</Txt></View> : null;
  const move = movementById[goal.move].name, says = a.goals.length ? `${goal.label}: the ${move.toLowerCase()} ${goal.why}` : null;
  const title = 'What do you want to be stronger for?', why = 'Choose as many as you like. The first one you choose leads your plan.';
  if (roomy) return <Frame title={title} why={why} says={says}><View style={z.panel}><Person move={goal.move} style={z.picWide} testID="on6-person" /></View>{rows}{note}<StrengthAsk /></Frame>;
  return (
    <Frame title={title} why={why} says={says} scroll={false}>
      <View style={z.goals}>
        <ScrollView style={z.goalList} contentContainerStyle={z.goalScroll} showsVerticalScrollIndicator={false}>{rows}{note}<StrengthAsk /></ScrollView>
        <View style={z.goalSide}><Person big move={goal.move} style={z.goalPic} testID="on6-person" /><View style={z.goalCaption}><Txt role="bodyStrong">{move}</Txt><Txt role="body" style={z.soft}>{`for ${goal.echo}`}</Txt></View></View>
      </View>
    </Frame>
  );
}
const StrengthAsk = () => <Ask testID="on6-ask-strength" ask="Is it too late for me?" source={{ name: 'Peterson and others, 2010', url: 'https://doi.org/10.1016/j.arr.2010.03.004' }}>No. Across 47 studies of people over 50, those who did strength training became about a quarter to a third stronger.</Ask>;

/** Three people, three places to begin. The answer is the kind of training shown in its own row. */
export function ExperiencePage() {
  const { a, set } = useFlow(), roomy = useRoomy(), chosen = EXPERIENCES.find((e) => e.id === a.experience);
  return (
    <Frame title="How much strength training have you done?" why="This sets where you begin: which version of each exercise, and how many sets." says={chosen?.back}>
      <View style={z.group} accessibilityRole="radiogroup">
        {EXPERIENCES.map((e) => { const on = a.experience === e.id; return (
          <Pressable key={e.id} testID={`on6-level-${e.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => set({ experience: e.id })} style={({ pressed }) => [z.level, roomy && z.stacked, on && z.chosen, pressed && z.pressed]}>
            <View style={z.levelWords}><Txt role="bodyStrong">{e.label}</Txt><Txt role="body" style={z.soft}>{e.detail}</Txt><View style={z.levelStart}><Txt role="body">{`Begin with: ${movementById[e.move].name.toLowerCase()}`}</Txt></View></View>
            <Person move={e.move} playing={!chosen || on} style={roomy ? z.picWide : z.levelPic} />
            <View style={z.itemTick}><Tick on={on} /></View>
          </Pressable>
        ); })}
      </View>
      <Ask testID="on6-ask-back" ask="Does strength come back after a break?" source={{ name: 'Halonen and others, 2024', url: 'https://doi.org/10.1111/sms.14739' }}>In this study it did. Adults trained, stopped for ten weeks and started again, and got their strength back quickly. They were in their early thirties on average, so give yourself time.</Ask>
    </Frame>
  );
}

/** Age, then weight. Each says what it changes, and each can be passed. */
export function About() {
  const { a, set, open, close } = useFlow(), roomy = useRoomy(), skip = (what: 'age' | 'weight') => open({ title: what === 'age' ? 'Leave out your age?' : 'Leave out your weight?', body: (
    <View style={z.group}>
      <Txt role="body">{what === 'age' ? 'That’s fine. We’ll begin with 75 seconds of rest between sets, and your coach will adjust it with you.' : 'That’s fine. We’ll begin with the easiest version of sit-to-stands and push-ups, and find your level in your first workout.'}</Txt>
      <Push label="Leave it out" onPress={() => { set(what === 'age' ? { age: 'private' } : { pounds: 'private' }); close(); }} testID="on6-skip-yes" />
      <Push tone="quiet" label="I’ll answer it" onPress={close} testID="on6-skip-no" />
    </View>
  ) });
  const age = AGES.find((x) => x.id === a.age), pounds = typeof a.pounds === 'number' ? a.pounds : null, start = pounds ?? 170, unit = a.units, shown = Math.round(unit === 'lb' ? start : start * KG), range = WEIGHT_RANGE[unit];
  const put = (v: number) => set({ pounds: unit === 'lb' ? v : v / KG, fromHealth: false });
  const fill = () => open({ title: 'From Apple Health', body: (
    <View style={z.group}>
      <Txt role="body">{`Age: ${HEALTH_SAMPLE.years}\nWeight: ${HEALTH_SAMPLE.pounds} lb`}</Txt><Txt role="body" style={z.soft}>We read these two once, to fill in this page. This preview shows a sample.</Txt>
      <Push label="Use these" onPress={() => { set({ age: ageBand(HEALTH_SAMPLE.years), pounds: HEALTH_SAMPLE.pounds, fromHealth: true }); close(); }} testID="on6-health-use" />
      <Push tone="quiet" label="I’ll enter them myself" onPress={close} testID="on6-health-no" />
    </View>
  ) });
  const says = a.pounds === 'private' ? 'We’ll begin with the easiest versions and find your level in your first workout.' : pounds !== null ? 'Push-ups use your own weight too, so yours start at a wall or a bench until we’ve seen you do a few.' : null;
  return (
    <Frame title="Your age and weight" why="They set how long you rest, and how hard the exercises that use your own body will be." says={says} picture={pounds !== null ? 'wall-push-up' : null}>
      <Push tone="quiet" small label={a.fromHealth ? 'Filled in from Apple Health' : 'Fill in from Apple Health'} icon={a.fromHealth ? 'check' : undefined} onPress={fill} testID="on6-health" />
      <View style={z.group}>
        <Txt role="bodyStrong">How old are you?</Txt>
        <View style={z.pills} accessibilityRole="radiogroup">{AGES.map((x) => <Chip key={x.id} label={x.label} on={a.age === x.id} onPress={() => set({ age: x.id, fromHealth: false })} testID={`on6-age-${x.id}`} />)}</View>
        {age ? <Txt role="body" style={z.soft}>{`Rest between sets: ${age.rest} seconds to begin with.`}</Txt> : a.age === 'private' ? <Txt role="body" style={z.soft}>Left out. Rest begins at 75 seconds.</Txt> : <Link label="I’d rather not say" onPress={() => skip('age')} testID="on6-age-skip" />}
      </View>
      {a.age ? (
        <View style={z.group} testID="on6-weight">
          <View style={z.between}><Txt role="bodyStrong">How much do you weigh?</Txt><View style={z.units} accessibilityRole="radiogroup" accessibilityLabel="Pounds or kilograms">{(['lb', 'kg'] as const).map((u) => <Pressable key={u} testID={`on6-unit-${u}`} accessibilityRole="radio" accessibilityState={{ checked: unit === u }} onPress={() => set({ units: u })} style={[z.unit, unit === u && z.unitOn]}><Txt role="bodyStrong" maxFontSizeMultiplier={1.5} style={unit === u ? z.onGreen : null}>{u}</Txt></Pressable>)}</View></View>
          <View style={z.scale}>
            <View style={[z.scaleTop, roomy && z.stacked]}>
              <Person move="sit-to-stand" style={roomy ? z.picWide : z.scalePic} testID="on6-person" />
              <View style={[z.scaleWords, roomy && z.scaleWordsWide]}>
                <Txt role="body">When you stand up, your legs lift you:</Txt>
                <Txt role="value" testID="on6-weight-value">{a.pounds === 'private' ? 'Left out' : `${shown} ${unit}`}</Txt>
                <View style={z.row}><Nudge by="minus" label="Less" onPress={() => put(shown - 1)} /><View style={z.gapWide} /><Nudge by="plus" label="More" onPress={() => put(shown + 1)} /></View>
              </View>
            </View>
            <Ruler value={shown} range={range} unit={unit} onChange={put} />
          </View>
          {pounds === null && a.pounds !== 'private' ? <View style={z.between}><Push small label={`${shown} ${unit} is right`} onPress={() => put(shown)} testID="on6-weight-set" /><Link label="I’d rather not say" onPress={() => skip('weight')} testID="on6-weight-skip" /></View> : a.pounds !== 'private' ? <Link label="I’d rather not say" onPress={() => skip('weight')} testID="on6-weight-skip" /> : null}
        </View>
      ) : null}
    </Frame>
  );
}
