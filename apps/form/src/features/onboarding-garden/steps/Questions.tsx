// The seven questions. Each one is a handful of seeds in the earth; the garden above answers back at once.
import { Pressable, StyleSheet, View } from 'react-native';
import { useState } from 'react';
import { Icon } from '../../shared/icons';
import { FlowerMark, PartMark, type Part } from '../garden/FlowerMark';
import { plotX, type Kit, type Place } from '../garden/types';
import {
  AGES, CARE_AREAS, careList, DAY_NAMES, DAY_SHORT, EXPERIENCES, GOALS, KITS, MINUTES, movesPerSession, PLACES, toggle, toggleGoal, toggleKit,
  URGENT_SIGNS, warmUpMinutes, weekWords, type Goal,
} from '../model';
import { layout as L, palettes, seedCorners, space, type Look } from '../tokens';
import { QuietButton, Seed, Settle, Sheet, Tick, Txt, useGardenUi } from '../ui';
import { EarthLabel, Grew, Question, Stack } from './shared';
import type { StepProps, StepView } from './types';

const KIT_MARK: Record<Kit, Part> = { dumbbells: 'stones', kettlebell: 'can', bands: 'vine', bench: 'bench', body: 'butterfly' };
const PLACE_MARK: Record<Place, Part> = { home: 'home', gym: 'glasshouse', outdoors: 'trees' };

/* ---------------- 1. how it looks ---------------- */

export const look: StepView = {
  Sky: ({ why }) => <Question title="Which is easier to read?" lead="Switch any time with Aa, up in the corner." whyLabel="About these two looks" onWhy={() => why('look')} />,
  Earth: ({ answers, update }) => (
    <Stack>
      <View style={s.pair} accessibilityRole="radiogroup">
        <LookSeed look="standard" title="Soft light" detail="The full picture" index={0} chosen={answers.look === 'standard'} onPress={() => update({ look: 'standard' })} />
        <LookSeed look="clear" title="Easier to see" detail="Bigger, bolder words" index={1} chosen={answers.look === 'clear'} onPress={() => update({ look: 'clear' })} />
      </View>
    </Stack>
  ),
};

/** Shows each look as itself: its own sky, earth and lettering, whichever look is on now. */
function LookSeed({ look: own, title, detail, chosen, onPress, index }: { look: Look; title: string; detail: string; chosen: boolean; onPress: () => void; index: number }) {
  const { color, large } = useGardenUi();
  const p = palettes[own];
  const clear = own === 'clear';
  const [tl, tr, br, bl] = seedCorners[index];
  return (
    <Settle index={index} style={s.fill}>
      <Pressable testID={`garden-look-${own}`} accessibilityRole="radio" accessibilityState={{ checked: chosen }} accessibilityLabel={`${title}. ${detail}`} onPress={onPress}
        style={({ pressed }) => [s.look, {
          borderTopLeftRadius: tl, borderTopRightRadius: tr, borderBottomRightRadius: br, borderBottomLeftRadius: bl,
          borderColor: chosen ? color.chosenEdge : color.seedEdge, borderWidth: chosen ? L.seed.chosenEdge * 1.6 : L.seed.edge,
          backgroundColor: chosen ? color.chosen : color.seed, transform: pressed ? [{ translateY: L.press.sink }] : [],
        }]}>
        <View style={[s.lookPreview, { backgroundColor: p.day[1], borderTopLeftRadius: tl - space.s6, borderTopRightRadius: tr - space.s6 }]}>
          <Txt role="hero" allowFontScaling={false} style={{ color: p.ink }}>Aa</Txt>
          <View style={s.lookFlower}><FlowerMark kind="sunflower" size={clear ? 46 : 38} clear={clear} /></View>
          <View style={[s.lookEarth, { backgroundColor: p.earth }]} />
        </View>
        <View style={s.lookWords}>
          <View style={s.fill}>
            <Txt role="strong">{title}</Txt>
            {large ? null : <Txt role="small" tone="soft">{detail}</Txt>}
          </View>
        </View>
        {chosen ? <View style={s.lookTick}><Tick /></View> : null}
      </Pressable>
    </Settle>
  );
}

/* ---------------- 2. what they want ---------------- */

export const goals: StepView = {
  Sky: ({ why }) => <Question title="What would you like to grow?" lead="Pick up to three. The first one leads." onWhy={() => why('goals')} />,
  Earth: GoalsEarth,
};

function GoalsEarth({ answers, update }: StepProps) {
  const { clear, large, short } = useGardenUi();
  const [last, setLast] = useState<Goal | null>(answers.goals[answers.goals.length - 1] ?? null);
  const shown = GOALS.find((goal) => goal.id === last && answers.goals.includes(goal.id)) ?? GOALS.find((goal) => goal.id === answers.goals[0]);
  const columns = large ? [GOALS] : [GOALS.filter((_, i) => i % 2 === 0), GOALS.filter((_, i) => i % 2 === 1)];
  return (
    <Stack>
      <Grew mark={shown ? <FlowerMark kind={shown.flower} size={34} clear={clear} /> : <PartMark part="seed" size={30} clear={clear} />}>
        {shown ? `${shown.flowerName}, ${shown.grew}` : 'Tap a seed. A flower grows for each thing you choose.'}
      </Grew>
      <View style={s.columns}>
        {columns.map((column, c) => (
          <View key={column[0].id} style={[s.column, c === 1 && s.columnLow]}>
            {column.map((goal, i) => {
              const order = answers.goals.indexOf(goal.id);
              return (
                <Seed key={goal.id} cornerTick kind="checkbox" index={i * 2 + c} title={goal.title} chosen={order !== -1} testID={`garden-goal-${goal.id}`}
                  mark={<FlowerMark kind={goal.flower} size={short ? L.seed.shortGlyph : L.seed.glyph} clear={clear} />}
                  onPress={() => { update({ goals: toggleGoal(answers.goals, goal.id) }); if (order === -1) setLast(goal.id); }} />
              );
            })}
          </View>
        ))}
      </View>
    </Stack>
  );
}

/* ---------------- 3. experience ---------------- */

export const experience: StepView = {
  Sky: ({ why }) => <Question title="How much strength work have you done?" lead="The stems grow to match. Every height is a good one." onWhy={() => why('experience')} />,
  Earth: ({ answers, update }) => {
    const chosen = EXPERIENCES.find((option) => option.id === answers.experience);
    return (
      <Stack>
        <Marked part="roots">{chosen?.grew ?? 'This sets how tall your stems stand and how deep the roots go.'}</Marked>
        <Stack tight radio>
          {EXPERIENCES.map((option, i) => (
            <Seed key={option.id} index={i} title={option.title} detail={option.detail} chosen={answers.experience === option.id} testID={`garden-experience-${option.id}`}
              style={i === 1 ? s.nudgeRight : s.nudgeLeft} mark={<SproutMark step={i} />} onPress={() => update({ experience: option.id })} />
          ))}
        </Stack>
      </Stack>
    );
  },
};

function SproutMark({ step }: { step: number }) {
  const { clear } = useGardenUi();
  return <PartMark part="sprout" size={24 + step * 7} clear={clear} />;
}

function Marked({ part, children }: { part: Part; children: string }) {
  const { clear } = useGardenUi();
  return <Grew mark={<PartMark part={part} size={30} clear={clear} />}>{children}</Grew>;
}

/* ---------------- 4. how often, how long ---------------- */

export const week: StepView = {
  Sky: ({ why }) => <Question title="Which days suit you?" lead="Tap the ground to plant a day, or to give it a rest." whyLabel="How many days is enough?" onWhy={() => why('week')} />,
  Over: ({ answers, update, size }) => {
    const cell = plotX(1, size.width) - plotX(0, size.width);
    return (
      <View style={s.fill} testID="garden-days">
        {answers.days.map((on, i) => (
          <Pressable key={DAY_NAMES[i]} testID={`garden-day-${i}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={DAY_NAMES[i]}
            accessibilityHint={on ? 'Makes it a rest day' : 'Plants a workout here'} onPress={() => update({ days: answers.days.map((v, d) => (d === i ? !v : v)) })}
            style={[s.day, { left: plotX(i, size.width) - cell / 2, width: cell, height: size.windowHeight + L.day.size + space.s12 }]}>
            {({ pressed }) => <DayTag label={DAY_SHORT[i]} on={on} pressed={pressed} index={i} width={cell - space.s4} />}
          </Pressable>
        ))}
      </View>
    );
  },
  Earth: ({ answers, update }) => (
    <Stack style={s.underDays}>
      <Txt role="small" tone="earth" accessibilityLiveRegion="polite" testID="garden-week-words">{weekWords(answers)}</Txt>
      <EarthLabel>How long each time?</EarthLabel>
      <View style={s.pair} accessibilityRole="radiogroup">
        {MINUTES.map((option, i) => (
          <Seed key={option.minutes} centered index={i + 1} style={s.fill} title={`${option.minutes} min`} detail={`${option.moves} moves`} chosen={answers.minutes === option.minutes}
            testID={`garden-minutes-${option.minutes}`} onPress={() => update({ minutes: option.minutes })} />
        ))}
      </View>
      <Marked part="leaf">{`${movesPerSession(answers.minutes)} leaves on each stem: one for every movement.`}</Marked>
    </Stack>
  ),
};

function DayTag({ label, on, pressed, index, width }: { label: string; on: boolean; pressed: boolean; index: number; width: number }) {
  const { color, large } = useGardenUi();
  const [tl, tr, br, bl] = seedCorners[index % seedCorners.length];
  const half = 0.6;
  return (
    <View style={[s.dayTag, {
      width, borderTopLeftRadius: tl * half, borderTopRightRadius: tr * half, borderBottomRightRadius: br * half, borderBottomLeftRadius: bl * half,
      backgroundColor: on ? color.chosen : 'transparent', borderColor: on ? color.chosenEdge : color.onEarthSoft,
      transform: pressed ? [{ translateY: L.press.sink }] : [],
    }]}>
      <Txt role="label" tone={on ? 'ink' : 'earth'} maxFontSizeMultiplier={large ? 1.5 : 1.15}>{large ? label.slice(0, 2) : label}</Txt>
    </View>
  );
}

/* ---------------- 5. place and kit ---------------- */

export const place: StepView = {
  Sky: ({ why }) => <Question title="Where will you train?" onWhy={() => why('place')} />,
  Earth: PlaceEarth,
};

function PlaceEarth({ answers, update }: StepProps) {
  const { clear, short, large } = useGardenUi();
  const [last, setLast] = useState<{ part: Part; grew: string } | null>(null);
  const spot = PLACES.find((option) => option.id === answers.place);
  const said = last ?? (spot ? { part: PLACE_MARK[spot.id], grew: spot.grew } : null);
  return (
    <Stack>
      <Marked part={said?.part ?? 'home'}>{said?.grew ?? 'Your garden settles into the place you choose.'}</Marked>
      <View style={large ? s.piled : s.pair} accessibilityRole="radiogroup">
        {PLACES.map((option, i) => (
          <Seed key={option.id} centered={!large} index={i} style={large ? undefined : s.fill} title={option.title} chosen={answers.place === option.id} testID={`garden-place-${option.id}`}
            mark={<PartMark part={PLACE_MARK[option.id]} size={short ? L.seed.shortGlyph : L.seed.glyph} clear={clear} />}
            onPress={() => { update({ place: option.id }); setLast({ part: PLACE_MARK[option.id], grew: option.grew }); }} />
        ))}
      </View>
      {answers.place && answers.place !== 'gym' ? (
        <>
          <EarthLabel>What do you have to hand?</EarthLabel>
          <View style={s.scatter}>
            {KITS.map((option, i) => (
              <Seed key={option.id} compact kind="checkbox" index={i + 3} title={option.title} chosen={answers.kit.includes(option.id)} testID={`garden-kit-${option.id}`}
                onPress={() => {
                  const adding = !answers.kit.includes(option.id);
                  update({ kit: toggleKit(answers.kit, option.id) });
                  if (adding) setLast({ part: KIT_MARK[option.id], grew: option.grew });
                }} />
            ))}
          </View>
        </>
      ) : null}
    </Stack>
  );
}

/* ---------------- 6. what to be careful with ---------------- */

export const care: StepView = {
  skippable: true,
  Sky: ({ why }) => <Question title="Anything we should go easy on?" lead="Optional. This isn’t a diagnosis." onWhy={() => why('care')} />,
  Earth: ({ answers, update }) => {
    const count = answers.care.length;
    return (
      <Stack>
        <Marked part="cane">
          {count ? `${count === 1 ? 'A cane' : `${count} canes`} for support. We’ll change the movements that ask a lot of your ${careList(answers)}.`
            : answers.careNone ? 'Lovely. No canes needed for now.' : 'Each place you choose gets a cane, to support the stem beside it.'}
        </Marked>
        <View style={s.scatter}>
          {CARE_AREAS.map((area, i) => (
            <Seed key={area.id} compact kind="checkbox" index={i} title={area.title} chosen={answers.care.includes(area.id)} testID={`garden-care-${area.id}`}
              onPress={() => update({ care: toggle(answers.care, area.id), careNone: false, worse: null })} />
          ))}
          <Seed compact kind="checkbox" index={8} title="Nothing right now" chosen={answers.careNone} testID="garden-care-none"
            onPress={() => update({ careNone: !answers.careNone, care: [], worse: null })} />
        </View>
      </Stack>
    );
  },
};

const WORSE = [
  { id: 'no', title: 'No, it’s been like this a while' },
  { id: 'yes', title: 'Yes' },
  { id: 'unsure', title: 'I’m not sure' },
] as const;

export const careCheck: StepView = {
  skippable: true,
  Sky: ({ answers, why }) => (
    <Question title="Is any of it new, severe or getting worse?" lead={`About your ${careList(answers)}. If it is, we’ll suggest getting it checked first.`} onWhy={() => why('care')} />
  ),
  Earth: ({ answers, update }) => (
    <Stack tight radio>
      {WORSE.map((option, i) => (
        <Seed key={option.id} index={i} title={option.title} chosen={answers.worse === option.id} testID={`garden-worse-${option.id}`}
          style={i === 1 ? s.nudgeRight : s.nudgeLeft} onPress={() => update({ worse: option.id })} />
      ))}
    </Stack>
  ),
};

export const carePause: StepView = {
  Sky: () => <Question title="Let’s get that checked first." />,
  Earth: CarePauseEarth,
};

function CarePauseEarth({ answers }: StepProps) {
  const { color } = useGardenUi();
  const [urgent, setUrgent] = useState(false);
  return (
    <Stack>
      <Settle style={[s.notice, { backgroundColor: color.careSoft }]}>
        <Txt role="strong">{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${careList(answers) || 'sore area'}.`}</Txt>
        <Txt>We’ve rested those movements in your plan. Everything else can still grow, and you can change this answer once you’ve been seen.</Txt>
        <QuietButton on="paper" label="When to get urgent care" icon="shield-alert" onPress={() => setUrgent(true)} testID="garden-urgent" />
      </Settle>
      <Sheet visible={urgent} title="Get help now" onClose={() => setUrgent(false)} testID="garden-urgent-sheet">
        <Txt role="strong">Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
        {URGENT_SIGNS.map((sign) => (
          <View key={sign} style={s.sign}>
            <View style={s.signMark}><Icon name="octagon-alert" size="inline" color={color.care} /></View>
            <Txt style={s.fill}>{sign}</Txt>
          </View>
        ))}
        <Txt role="small" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
      </Sheet>
    </Stack>
  );
}

/* ---------------- 7. body details ---------------- */

export const body: StepView = {
  skippable: true,
  Sky: ({ why }) => <Question title="Last one: about you" lead="Optional, and only what your plan uses." onWhy={() => why('body')} />,
  Earth: ({ answers, update }) => (
    <Stack>
      <Marked part="rain">
        {answers.age ? `Rain for your warm-up: ${warmUpMinutes(answers)} easy minutes before every workout.` : 'Your age range sets how long the warm-up is. It waters the garden.'}
      </Marked>
      <EarthLabel>Your age range</EarthLabel>
      <View style={s.scatter} accessibilityRole="radiogroup">
        {AGES.map((option, i) => (
          <Seed key={option.id} compact index={i} title={option.title} chosen={answers.age === option.id} testID={`garden-age-${option.id}`}
            onPress={() => update({ age: answers.age === option.id ? null : option.id })} />
        ))}
      </View>
      <EarthLabel>Show weights in</EarthLabel>
      <View style={s.scatter} accessibilityRole="radiogroup">
        {([['kg', 'Kilograms'], ['lb', 'Pounds']] as const).map(([id, title], i) => (
          <Seed key={id} compact index={i + 5} title={title} chosen={answers.unit === id} testID={`garden-unit-${id}`} onPress={() => update({ unit: id })} />
        ))}
      </View>
    </Stack>
  ),
};

const s = StyleSheet.create({
  fill: { flex: 1 },
  piled: { gap: L.seed.gap },
  pair: { flexDirection: 'row', gap: L.seed.gap },
  columns: { flexDirection: 'row', gap: L.seed.gap },
  column: { flex: 1, gap: L.seed.gap },
  columnLow: { paddingTop: L.seed.stagger },
  scatter: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  nudgeRight: { marginLeft: space.s28 },
  nudgeLeft: { marginRight: space.s28 },
  look: { overflow: 'hidden', padding: space.s6, gap: space.s8 },
  lookPreview: { alignItems: 'flex-start', justifyContent: 'flex-start', overflow: 'hidden', paddingHorizontal: space.s14, paddingTop: space.s8, paddingBottom: space.s28 },
  lookFlower: { position: 'absolute', right: space.s14, bottom: space.s14 },
  lookEarth: { position: 'absolute', left: 0, right: 0, bottom: 0, height: space.s16 },
  lookWords: { flexDirection: 'row', alignItems: 'center', gap: space.s6, paddingHorizontal: space.s8, paddingBottom: space.s8 },
  day: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'flex-end' },
  dayTag: { minHeight: L.day.size, alignItems: 'center', justifyContent: 'center', borderWidth: L.seed.edge },
  lookTick: { position: 'absolute', top: -space.s6, right: -space.s2 },
  underDays: { paddingTop: L.day.size },
  notice: { borderRadius: L.sheet.radius, padding: space.s16, gap: space.s12 },
  sign: { flexDirection: 'row', gap: space.s10 },
  signMark: { paddingTop: space.s2 },
});
