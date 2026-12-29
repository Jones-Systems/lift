// The content under the path, one screen at a time, and the way forward from each.
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { Icon } from '../shared/icons';
import { Figure } from './body/Figure';
import { Still } from './body/Still';
import { hasFigure, personFor } from './figures';
import type { ScreenName } from './flow';
import {
  AGES, AREAS, areaWords, choicesOf, listOf, sessionLine, shortOf, stepKg, whatChanged, DAY_LETTER, DAY_NAME, EXPERIENCES, firstSession, GOAL_LIFE, GOAL_WHY, GOALS, hasWeights, kgOf, KITS, MAX_DAYS, needsCheck,
  optionsFor, PLACES, poundsOf, STRETCHES, studiesFor, toggle, weightText, type Answers, type Day, type Move, type Week,
} from './model';
import { allDone, anyLogged, adjust, answer, log, moveDone, onward, start, undo, type Left, type Workout } from './workout';
import type { Change, Note } from './Shell';
import type { DrawerId } from './sheets';
import { NOT_KNOWN, SOURCES, type SourceId } from './sources';
import { K, st } from './tokens';
import { Button, Chip, Choice, Help, Notice, Segments, SourceRow, Title, Txt, Unfold, useArrowKeys, useSetting } from './ui';

export type Local = { stretch: number; moment: number; tab: 'first' | 'weeks'; missedTab: 'week' | 'habit'; stage: readonly [number, number] | null };
export type ScreenProps = {
  answers: Answers; change: Change; local: Local; setLocal: Dispatch<SetStateAction<Local>>; open: (id: DrawerId) => void; go: (s: ScreenName) => void; next: () => void;
  weeks: readonly Week[]; selected: number | null; setSelected: (n: number | null) => void; toggleMissed: (n: number) => void; setNote: (n: Note | null) => void;
  /** Names a part of the page, and brings it into view when an answer has just opened it. */
  workout: Workout; setWorkout: (w: Workout) => void; finished: boolean;
  mark: (id: string) => (el: View | null) => void; reach: (id: string, until?: string, /** Waits until it has unfolded. */ opening?: boolean) => void;
};

export function ScreenOf({ screen, ...p }: ScreenProps & { screen: ScreenName }) {
  switch (screen) {
    case 'welcome': return <Welcome {...p} />;
    case 'look': return <LookScreen {...p} />;
    case 'goal': return <GoalScreen {...p} />;
    case 'notice': return <NoticeScreen {...p} />;
    case 'experience': return <ExperienceScreen {...p} />;
    case 'week': return <WeekScreen {...p} />;
    case 'missed': return <MissedScreen {...p} />;
    case 'place': return <PlaceScreen {...p} />;
    case 'care': return <CareScreen {...p} />;
    case 'session': return <SessionScreen {...p} />;
    case 'research': return <ResearchScreen {...p} />;
    case 'choices': return <ChoicesScreen {...p} />;
    case 'weights': return <WeightsScreen {...p} />;
    case 'plan': return <PlanScreen {...p} />;
    case 'save': return <SaveScreen {...p} />;
    case 'ready': return <ReadyScreen {...p} />;
    default: return <WorkoutScreen {...p} />;
  }
}

/** The button that leaves each screen. On a look ahead it first walks through what there is to see. */
export function FootOf({ screen, ready, answers, local, setLocal, open, go, next, setSelected, reach, workout, setWorkout, finished }: ScreenProps & { screen: ScreenName; ready: boolean }) {
  const button = (label: string, onPress: () => void, disabled = false) => <Button testID="on12-next" label={label} onPress={onPress} disabled={disabled} />;
  switch (screen) {
    case 'welcome': return button('Begin', next);
    case 'notice': return local.stretch < 2 ? button(`Next: ${STRETCHES[local.stretch + 1].title.toLowerCase()}`, () => { setSelected(null); setLocal((l) => ({ ...l, stretch: l.stretch + 1 })); }) : button('Continue', next);
    case 'session': return local.moment < MOMENTS.length - 1 ? button(`Next: ${MOMENTS[local.moment + 1].title.toLowerCase()}`, () => setLocal((l) => ({ ...l, moment: l.moment + 1 }))) : button('Continue', next);
    case 'care': return !ready && answers.areas.length ? button(answers.worse === null ? 'Two short questions first' : 'One more question', () => reach(answers.worse === null ? 'worse' : 'condition')) : button('Continue', next, !ready);
    case 'weights': return button(answers.bodyKg === null ? 'Start with the lightest' : 'Use these weights', next);
    case 'plan': return button('Keep this plan', next);
    case 'save': return null;
    case 'ready': return finished ? button('See your plan', () => go('plan')) : button(anyLogged(workout) ? 'Go on with the first session' : 'See the first session', () => open('start'));
    case 'workout': return <WorkoutFoot answers={answers} workout={workout} setWorkout={setWorkout} finished={finished} go={go} />;
    default: return button('Continue', next, !ready);
  }
}
/** The quieter way on. It stands under the button, or at the end of the page where the screen is small or the words are large. */
export function AsideOf({ screen, answers, change, open, go, next, finished, workout, setWorkout }: ScreenProps & { screen: ScreenName }) {
  const link = (testID: string, label: string, onPress: () => void) => <Button quiet testID={testID} label={label} onPress={onPress} />;
  switch (screen) {
    case 'welcome': return link('on12-sources', 'Read the research behind it', () => open('sources'));
    case 'care': return link('on12-skip', 'Skip this', () => { change({ areas: [], areasDone: 'skipped', worse: null, condition: 'skipped' }); next(); });
    case 'research': return answers.age ? null : link('on12-skip', 'Rather not say', () => change({ age: 'skip' }));
    case 'weights': return answers.bodyKg === null ? null : link('on12-skip', 'Clear it, start with the lightest', () => change({ bodyKg: null }));
    case 'ready': return finished ? null : link('on12-plan', 'Back to the whole plan', () => go('plan'));
    case 'workout': return finished ? link('on12-reopen', 'Back to the last set', () => setWorkout({ ...workout, closed: false })) : link('on12-leave', 'Leave, and keep what is logged', () => go('ready'));
    default: return null;
  }
}

/* ---------------- before the questions ---------------- */

function Welcome({ open }: ScreenProps) {
  return (
    <View style={st.stack12}>
      <Txt role="display" header>What the next twelve weeks are really like</Txt>
      <Txt role="lead" tone="soft">Some of it comes soon, some takes longer, and some stays hard. A few short answers redraw this path around you.</Txt>
      <View style={[st.row, st.stack4]}><Txt role="small" tone="soft" style={st.fill}>Why it fans out: in one 12-week program, people gained anywhere from 0% to 250% in strength.</Txt><Help testID="on12-help-spread" label="Where these numbers come from" onPress={() => open('source-spread')} /></View>
    </View>
  );
}

function LookScreen({ answers, change }: ScreenProps) {
  return (
    <View style={st.stack16}>
      <Title sub="You can switch at any time with Aa, at the top right.">Which is more comfortable to read?</Title>
      <View accessibilityRole="radiogroup" style={st.stack8}>
        <Choice testID="on12-look-standard" title="Standard" sub="Softer color, and more on one screen" on={answers.look === 'standard'} onPress={() => change({ look: 'standard' })} />
        <Choice testID="on12-look-clear" title="Easier to see" sub="Larger words, stronger contrast, outlined buttons" on={answers.look === 'clear'} onPress={() => change({ look: 'clear' })} />
      </View>
    </View>
  );
}
function Why({ children }: { children: string }) { const { tone: c } = useSetting(); return <View style={st.why}><Txt color={c.onChosen}>{children}</Txt></View>; }

function GoalScreen({ answers, change, open }: ScreenProps) {
  return (
    <View style={st.stack12}>
      <Title help={<Help label="Why we ask this" onPress={() => open('why-goal')} />}>What would you like to come more easily?</Title>
      <View accessibilityRole="radiogroup" style={st.stack8}>
        {GOALS.map((g) => <Choice key={g.id} testID={`on12-goal-${g.id}`} title={g.title} on={answers.goal === g.id} onPress={() => { if (answers.goal !== g.id) change({ goal: g.id }, `Toward ${g.short}, ${firstSession({ ...answers, goal: g.id }).moves[0].slot === 'hinge' ? 'hips' : 'legs'} first in every session.`); }}><Why>{GOAL_WHY[g.id]}</Why></Choice>)}
      </View>
    </View>
  );
}

/* ---------------- what to notice ---------------- */

const HONEST: readonly { text: string; source: SourceId | null }[] = [
  { text: 'Some soreness for a day or two is common at first. It is too early to look for strength.', source: null },
  { text: 'Habits took people about two months to settle, anywhere from 18 to 254 days.', source: 'habit' },
  { text: 'After twelve weeks on one program, people had gained from 0% to 250% in strength. That is from a study, not a promise from form.', source: 'spread' },
];
function NoticeScreen({ answers, local, setLocal, setSelected, open }: ScreenProps) {
  const life = GOAL_LIFE[answers.goal ?? 'floor'], at = local.stretch, honest = HONEST[at];
  return (
    <View style={st.stack16}>
      <Title>What to notice along the way</Title>
      <Segments testID="on12-stretch" label="Part of the path" value={at} onChange={(n) => { setSelected(null); setLocal((l) => ({ ...l, stretch: n })); }} options={STRETCHES.map((s, i) => ({ id: i, title: `Weeks ${s.weeks[0]}–${s.weeks[1]}` }))} />
      <Slide key={at}>
        <Txt role="lead">{life[at]}</Txt>
        <Sourced text={honest.text} source={honest.source} open={open} />
      </Slide>
    </View>
  );
}
/** A sentence in the flow. With a study behind it, a question mark opens that study. */
function Sourced({ text, source, open }: { text: string; source: SourceId | null; open: (id: DrawerId) => void }) {
  if (!source) return <Txt tone="soft">{text}</Txt>;
  return <View style={[st.row, st.top, st.stack4]}><Txt tone="soft" style={st.fill}>{text}</Txt><Help testID={`on12-help-${source}`} label={`About this finding: ${SOURCES[source].title}`} onPress={() => open(`source-${source}`)} /></View>;
}
function Slide({ children }: { children: React.ReactNode }) { return <View style={st.stack16}>{children}</View>; }

/* ---------------- experience and week ---------------- */

function ExperienceScreen({ answers, change, open }: ScreenProps) {
  const said = { new: 'The first three weeks are now for learning.', returning: 'The first two weeks now stay light.', regular: 'One week to find your weights, then the work grows.' };
  return (
    <View style={st.stack12}>
      <Title help={<Help label="Why we ask this" onPress={() => open('why-experience')} />}>How familiar is strength training?</Title>
      <View accessibilityRole="radiogroup" style={st.stack8}>
        {EXPERIENCES.map((e) => <Choice key={e.id} testID={`on12-experience-${e.id}`} title={e.title} sub={e.sub} on={answers.experience === e.id} onPress={() => { if (answers.experience !== e.id) change({ experience: e.id }, said[e.id]); }}><Why>{e.why}</Why></Choice>)}
      </View>
      {answers.experience === 'new' ? <Sourced text="One in four comes from a national survey, in which people reported their own activity." source="survey" open={open} /> : answers.experience === 'returning' ? <Sourced text="The people in that trial were around 32. Older men were studied separately." source="layoff" open={open} /> : null}
    </View>
  );
}

function WeekScreen({ answers, change, open, setNote }: ScreenProps) {
  const { tone: c } = useSetting(), n = answers.days.length;
  const flip = (d: Day) => {
    if (n >= MAX_DAYS && !answers.days.includes(d)) { setNote({ text: 'Four days is the most form starts with. Take one off to move it.', before: null }); return; }
    const days = toggle(answers.days, d).sort((a, b) => a - b); change({ days }, days.length ? `${DAY_NAME[d]} ${days.length > n ? 'added to' : 'taken out of'} all twelve weeks.` : 'No days left. Choose at least one.');
  };
  return (
    <View style={st.stack20}>
      <Title help={<Help label="Why days and minutes" onPress={() => open('why-week')} />}>Which days could you give it?</Title>
      <View style={st.days}>
        {DAY_LETTER.map((letter, i) => {
          const on = answers.days.includes(i as Day);
          return (
            <Pressable key={DAY_NAME[i]} testID={`on12-day-${i}`} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={DAY_NAME[i]} onPress={() => flip(i as Day)} style={({ pressed }) => [st.day, st.edged, { backgroundColor: on ? c.chosen : pressed ? c.press : c.rest, borderColor: c.line }]}>
              <Txt role="strong" color={on ? c.onChosen : c.ink}>{letter}</Txt>
            </Pressable>
          );
        })}
      </View>
      <View style={st.stack8}>
        <Txt role="strong">How long is a session?</Txt>
        <Segments testID="on12-minutes" label="Minutes in a session" value={answers.minutes} onChange={(minutes) => { if (minutes !== answers.minutes) change({ minutes }, `Sessions are now ${minutes} minutes.`); }} options={[{ id: 20, title: '20 min' }, { id: 30, title: '30 min' }, { id: 45, title: '45 min' }]} />
      </View>
      {n === 0 ? null : n === 1 ? <Sourced text="One day is a real start. Among 14,690 adults, one short weekly session built roughly 30–50% more strength in the first year. Those are gym records, not a promise." source="once" open={open} />
        : <Sourced text={n === 2 ? 'The World Health Organization recommends at least two days of strength work. You have two.' : `The World Health Organization recommends at least two days of strength work. You have ${n === 3 ? 'three' : 'four'}.`} source="who" open={open} />}
    </View>
  );
}

/* ---------------- missed weeks ---------------- */

function MissedScreen({ local, setLocal, answers, change, open }: ScreenProps) {
  const habit = local.missedTab === 'habit';
  return (
    <View style={st.stack16}>
      <Title>Some weeks will not happen</Title>
      <Segments testID="on12-missed-tab" label="What to look at" value={local.missedTab} onChange={(missedTab) => setLocal((l) => ({ ...l, missedTab }))} options={[{ id: 'week', title: 'A missed week' }, { id: 'habit', title: 'Making it a habit' }]} />
      <Slide key={local.missedTab}>
        <Txt role="lead">{habit ? 'There is no day on which it becomes automatic. For some people it took under three weeks, for others most of a year.' : 'Travel, a cold, a full house. Your plan leaves a gap, repeats the last week you did, and carries on.'}</Txt>
        {habit ? <Sourced text="Missing one day didn’t set people back." source="habit" open={open} />
          : <Sourced text="In one trial, people who took a 10-week break finished level with those who never stopped." source="layoff" open={open} />}
        {!habit && answers.missed.length > 1 ? <Button quiet label="Put every week back" onPress={() => change({ missed: [] }, 'All twelve weeks are back.')} /> : null}
      </Slide>
    </View>
  );
}

/* ---------------- place, care ---------------- */

function PlaceScreen({ answers, change, open, mark, reach }: ScreenProps) {
  const gym = answers.place === 'gym', session = firstSession(answers);
  const set = (patch: Partial<Answers>) => { const after = { ...answers, ...patch, swaps: {} }; change({ ...patch, swaps: {} }, answers.place === null ? (patch.place === 'gym' ? 'Your first session is set up for a gym.' : 'This is what you can do with nothing at all.') : whatChanged(answers, after)); };
  return (
    <View style={st.stack16}>
      <Title help={<Help label="Why we ask this" onPress={() => open('why-place')} />}>Where will you train, and with what?</Title>
      <Segments testID="on12-place" label="Place" value={answers.place} onChange={(place) => { if (place !== answers.place) { set({ place }); reach('kit'); } }} options={PLACES} />
      {answers.place && !gym ? (
        <View style={st.stack8} ref={mark('kit')}>
          <Txt role="strong">{answers.place === 'both' ? 'What is at home?' : 'What is already there?'}</Txt>
          <View style={st.wrap}>
            {KITS.map((k) => <Chip key={k.id} testID={`on12-kit-${k.id}`} title={k.title} on={answers.kit.includes(k.id)} onPress={() => set({ kit: toggle(answers.kit, k.id) })} />)}
            <Chip testID="on12-kit-none" title="Nothing yet" on={answers.kit.length === 0} onPress={() => { if (answers.kit.length) set({ kit: [] }); }} />
          </View>
        </View>
      ) : null}
      <View style={st.stack8} accessibilityLiveRegion="polite">
        <Txt role="strong">{answers.place === 'both' ? 'Your first session, at home' : answers.place ? 'Your first session so far' : 'With nothing at all, you can already do this'}</Txt>
        <Strip answers={answers} />
        {answers.place ? session.gaps.map((g) => <Txt key={g} tone="soft">{g}</Txt>) : null}
      </View>
    </View>
  );
}

/** The first session in pictures, sideways. */
function Strip({ answers }: { answers: Answers }) {
  const { tone: c } = useSetting();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.bleed} contentContainerStyle={st.strip}>
      {firstSession(answers).moves.map((m) => (
        <View key={m.id} style={[st.stripItem, st.edged, { backgroundColor: c.rest, borderColor: c.line }]}>
          {hasFigure(m.figure) ? <View style={st.stripArt}><Still move={m.figure} middle age={personFor(m.slot)} label="" /></View> : null}
          <Txt role="small" strong>{m.name}</Txt>
        </View>
      ))}
    </ScrollView>
  );
}

/** What minding an area really changed in the first session. */
function gentlerLine(a: Answers): string {
  const near = (x: Answers['areas'][number]) => a.areas.includes(x), moves = firstSession(a).moves, parts: string[] = [];
  if ((near('knee') || near('hip') || near('balance')) && moves.some((m) => m.id === 'chair-squat')) parts.push('a seat behind every squat');
  if (near('back') && moves.some((m) => m.id === 'hip-hinge')) parts.push('empty hands when you bend');
  if ((near('shoulder') || near('wrist') || near('neck')) && moves.some((m) => m.id === 'raised-push-up')) parts.push('hands up high when you push');
  return `Your ${areaWords(a.areas)} ${a.areas.length > 1 ? 'set' : 'sets'} the pace: ${listOf([...parts, 'one more light week'])}.`;
}
function CareScreen({ answers, change, open, mark, reach }: ScreenProps) {
  const some = answers.areas.length > 0, words = areaWords(answers.areas);
  return (
    <View style={st.stack16}>
      <Title help={<Help testID="on12-help-care" label="Why we ask, and what happens with your answer" onPress={() => open('why-care')} />}>Is there anything to be careful with?</Title>
      <View style={st.wrap}>
        {AREAS.map((a) => <Chip key={a.id} testID={`on12-area-${a.id}`} title={a.title} on={answers.areas.includes(a.id)} onPress={() => { const areas = toggle(answers.areas, a.id); change({ areas, areasDone: null, worse: null, swaps: {} }, areas.length ? `Gentler choices for your ${areaWords(areas)}, and one more light week.` : 'No areas chosen.'); }} />)}
        <Chip testID="on12-area-none" title="Nothing right now" on={answers.areasDone === 'none'} onPress={() => { change({ areas: [], areasDone: 'none', worse: null }, some ? 'No areas to mind. The extra light week is gone.' : undefined); reach('condition'); }} />
      </View>
      {some ? (
        <View style={st.stack8} ref={mark('worse')}>
          <Txt role="strong">{`Is anything about your ${words} new, severe or getting worse?`}</Txt>
          <Segments testID="on12-worse" label="New, severe or getting worse" value={answers.worse} onChange={(worse) => { change({ worse }); if (worse === 'no') reach('condition'); else reach('worse', 'pause'); }} options={[{ id: 'no', title: 'No' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' }]} />
        </View>
      ) : null}
      {answers.worse === 'yes' || answers.worse === 'unsure' ? (
        <View ref={mark('pause')}><Notice testID="on12-pause" title="Let’s get that checked first">
          <Txt>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${words}.`}</Txt>
          <Button quiet testID="on12-urgent" label="When to get urgent care" onPress={() => open('urgent')} />
        </Notice></View>
      ) : null}
      {some || answers.areasDone ? (
        <View style={st.stack8} ref={mark('condition')}>
          <Txt role="strong">Do you have a heart, metabolic or kidney condition, or chest pain, faintness or unusual breathlessness with effort?</Txt>
          <Segments testID="on12-condition" label="A condition or symptoms with effort" value={answers.condition === 'skipped' ? null : answers.condition} onChange={(condition) => { change({ condition }); reach('condition'); }} options={[{ id: 'no', title: 'No' }, { id: 'yes', title: 'Yes' }]} />
          {answers.condition === 'yes' ? (
            <Notice title="Please speak with your clinician before you start"><Txt>We will finish your plan and keep it for you. The first session stays closed until you tell us you can begin.</Txt><Button quiet label="When to get urgent care" onPress={() => open('urgent')} /></Notice>
          ) : answers.condition === 'no' ? <Sourced text={some && answers.worse === 'no' ? `You can start gently. ${gentlerLine(answers)}` : 'People without symptoms or these conditions can start gently. If something changes, check with a doctor first.'} source="clearance" open={open} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/* ---------------- the first session, ahead of time ---------------- */

const MOMENTS: readonly { title: string; text: string; honest: string; source: SourceId | null }[] = [
  { title: 'Before', text: 'You watch the movement once and pick up something light. Nothing starts until you say so.', honest: 'Feeling clumsy is part of a first time. It is not a sign that this is not for you.', source: null },
  { title: 'First set', text: 'It should feel almost too easy. Afterward, form asks how many more you could have done.', honest: 'If the answer is three or more, the next set goes up a little.', source: null },
  { title: 'Last set', text: 'Slower, warmer, and you know you have worked. You stop while one or two more were still there.', honest: 'You don’t have to train until you can’t do another.', source: 'failure' },
  { title: 'Next day', text: 'Getting out of a chair may remind you of yesterday. Some soreness for a day or two is common with new movements.', honest: 'Minor complaints are somewhat more common when people exercise. Sharp or worsening pain is a reason to stop.', source: 'safety' },
];
function SessionScreen({ answers, local, setLocal, open }: ScreenProps) {
  const { still, large, short } = useSetting(), m = MOMENTS[local.moment], first = firstSession(answers).moves.find((x) => hasFigure(x.figure));
  return (
    <View style={st.stack12}>
      <Title>What the first session feels like</Title>
      <Segments testID="on12-moment" label="Moment" value={local.moment} onChange={(moment) => setLocal((l) => ({ ...l, moment }))} options={MOMENTS.map((x, i) => ({ id: i, title: x.title }))} />
      <Slide key={local.moment}>
        <Txt role="lead">{m.text}</Txt>
        {m.source ? <Sourced text={m.honest} source={m.source} open={open} /> : <Txt tone="soft">{m.honest}</Txt>}
      </Slide>
      {first && hasFigure(first.figure) && !large ? <Person id={first.figure} name={first.name} playing={local.moment === 1 || local.moment === 2} low={short} still={still} open={open} slot={first.slot} /> : null}
    </View>
  );
}
function Person({ id, name, playing, low, tall, tiny, still, open, slot }: { id: string; name: string; playing: boolean; low?: boolean; tall?: boolean; tiny?: boolean; still: boolean; open: (id: DrawerId) => void; slot: Move['slot'] }) {
  const { ground } = useSetting(), [live, setLive] = useState(false);
  if (!hasFigure(id)) return null;
  return (
    <View style={st.tight}>
      <View style={[tiny ? st.figureShort : low ? st.figureLow : tall ? st.figureTall : st.figure, st.figureBox]}><Figure move={id} playing={playing} ground={ground} age={personFor(slot)} reduceMotion={still} label={`A person doing the ${name.toLowerCase()}`} onLive={setLive} testID="on12-figure" /></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Credit for the figure" onPress={() => open('credit')} style={st.creditHit}><Txt role="tiny" tone="soft" center>{live ? `${name}. Drag to turn. Figure credit` : `${name}. Figure credit`}</Txt></Pressable>
    </View>
  );
}

/* ---------------- research ---------------- */

function ResearchScreen({ answers, change, open, mark, reach }: ScreenProps) {
  const [at, setAt] = useState<SourceId | null>(null), studies = studiesFor(answers.age);
  return (
    <View style={st.stack12}>
      <Title help={<Help label="Why we ask your age" onPress={() => open('why-age')} />} sub="Choose one to see the research closest to you.">How old are you?</Title>
      <View style={st.wrap}>{AGES.map((a) => <Chip key={a.id} multi={false} testID={`on12-age-${a.id}`} title={a.title} on={answers.age === a.id} onPress={() => { setAt(null); change({ age: a.id }); reach('studies'); }} />)}</View>
      {answers.age ? <View style={st.stack8} ref={mark('studies')}>{studies.map((s) => <SourceRow key={`${answers.age}-${s}`} id={s} open={at === s} onToggle={() => setAt(at === s ? null : s)} />)}</View> : null}
    </View>
  );
}

function ChoicesScreen({ answers }: ScreenProps) {
  const [at, setAt] = useState<SourceId | 'limits' | null>(null), { tone: c, still } = useSetting(), flip = (id: SourceId | 'limits') => setAt(at === id ? null : id);
  return (
    <View style={st.stack12}>
      <Title sub="Open one to see the study it comes from.">How a study becomes a choice in your plan</Title>
      <View style={st.stack8}>
        {choicesOf(answers).map((x) => <SourceRow key={x.source} id={x.source} lead={x.choice} open={at === x.source} onToggle={() => flip(x.source)} />)}
        <View style={[st.move, st.edged, { backgroundColor: c.rest, borderColor: c.line }]}>
          <Pressable testID="on12-limits" accessibilityRole="button" aria-expanded={at === 'limits'} onPress={() => flip('limits')} style={st.moveHead}>
            <Txt role="strong" style={st.fill}>What form does not know</Txt><Icon name={at === 'limits' ? 'chevron-up' : 'chevron-down'} size="inline" color={c.soft} />
          </Pressable>
          {at === 'limits' ? <Unfold still={still}><View style={st.moveOpen}>{NOT_KNOWN.map((line) => <Txt key={line}>{line}</Txt>)}</View></Unfold> : null}
        </View>
      </View>
    </View>
  );
}

/* ---------------- first weights ---------------- */

const LIGHTEST = 40, HEAVIEST = 160, USUAL = 75;
function WeightsScreen({ answers, change, open }: ScreenProps) {
  const { tone: c } = useSetting(), kg = answers.bodyKg ?? USUAL, metric = answers.unit === 'kg', shown = metric ? Math.round(kg) : poundsOf(kg), [wide, setWide] = useState(1), [left, setLeft] = useState(0);
  const box = useRef<View | null>(null), put = (n: number) => change({ bodyKg: Math.min(HEAVIEST, Math.max(LIGHTEST, metric ? n : kgOf(n))) });
  const slide = (e: GestureResponderEvent) => put(Math.round((LIGHTEST + (HEAVIEST - LIGHTEST) * Math.min(1, Math.max(0, (e.nativeEvent.pageX - left) / wide))) / (metric ? 1 : kgOf(1))));
  const share = `${((kg - LIGHTEST) / (HEAVIEST - LIGHTEST)) * 100}%` as const, live = { ...answers, bodyKg: answers.bodyKg }, moves = firstSession(live).moves.filter((m) => m.loaded === 'pair' || m.loaded === 'bar');
  const nudge = (by: number) => put(answers.bodyKg === null ? shown : shown + by), step = (by: number) => <Pressable testID={`on12-weight-${by > 0 ? 'more' : 'less'}`} accessibilityRole="button" accessibilityLabel={`One ${metric ? 'kilogram' : 'pound'} ${by > 0 ? 'more' : 'less'}`} onPress={() => nudge(by)} style={({ pressed }) => [st.stepBtn, st.edged, { backgroundColor: pressed ? c.press : c.rest, borderColor: c.line }]}><Icon name={by > 0 ? 'plus' : 'minus'} color={c.ink} /></Pressable>;
  useArrowKeys(box, nudge);
  return (
    <View style={st.stack16}>
      <Title help={<Help label="Why we ask your body weight" onPress={() => open('why-weight')} />} sub="Drag, or tap plus and minus. It only suggests first weights, and you can skip it.">About how much do you weigh?</Title>
      <View style={st.between}>
        {step(-1)}
        <View style={[st.center, st.fill]}><Txt role="display" testID="on12-weight">{answers.bodyKg === null ? 'Not set' : `${shown} ${answers.unit}`}</Txt></View>
        {step(1)}
      </View>
      <View testID="on12-weight-slider" accessible accessibilityRole="adjustable" accessibilityLabel="Body weight" focusable aria-valuemin={metric ? LIGHTEST : poundsOf(LIGHTEST)} aria-valuemax={metric ? HEAVIEST : poundsOf(HEAVIEST)} aria-valuenow={shown} aria-valuetext={answers.bodyKg === null ? 'Not set' : `${shown} ${answers.unit}`} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        onLayout={(e) => setWide(e.nativeEvent.layout.width)} ref={(v) => { box.current = v; v?.measure?.((_x, _y, _w, _h, x) => { if (x !== undefined && Math.abs(x - left) > 1) setLeft(x); }); }}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false} onResponderGrant={slide} onResponderMove={slide} style={st.sliderHit}>
        <View style={[st.sliderTrack, { backgroundColor: c.help }]} pointerEvents="none">{answers.bodyKg === null ? null : <View style={[st.sliderFill, { width: share, backgroundColor: c.action }]} />}</View>
        {answers.bodyKg === null ? null : <View pointerEvents="none" style={[st.sliderThumb, { left: share, backgroundColor: c.action }]} />}
      </View>
      <Segments testID="on12-unit" label="Unit" value={answers.unit} onChange={(unit) => change({ unit })} options={[{ id: 'lb', title: 'Pounds' }, { id: 'kg', title: 'Kilograms' }]} />
      <View style={st.stack8}>
        <Txt role="strong">{answers.bodyKg === null ? 'First weights, the lightest' : 'First weights'}</Txt>
        {moves.map((m) => <View key={m.id} style={st.between}><Txt style={st.fill}>{m.name}</Txt><Txt strong>{`${weightText(live, m.sets[m.sets.length - 1].kg, m.loaded)}${m.loaded === 'pair' ? ' each' : ''}`}</Txt></View>)}
      </View>
    </View>
  );
}

/* ---------------- the plan ---------------- */

function PlanScreen(p: ScreenProps) {
  const { answers, local, setLocal, setSelected, mark, reach } = p, short_ = shortOf(answers), session = firstSession(answers), [openMove, setOpenMove] = useState<string | null>(null);
  return (
    <View style={st.stack12}>
      <Title>Your plan, and why</Title>
      <Segments testID="on12-plan-tab" label="Part of the plan" value={local.tab} onChange={(tab) => { setSelected(null); setLocal((l) => ({ ...l, tab, stage: null })); }} options={[{ id: 'first', title: 'First session' }, { id: 'weeks', title: 'Twelve weeks' }]} />
      {local.tab === 'first' ? (
        <View style={st.stack8}>
          <Txt tone="soft">{`${sessionLine(session)}${short_ ? ` ${session.moves[0].name} comes first, for ${short_}.` : ''}`}</Txt>
          {session.moves.map((m) => <View key={m.slot} ref={mark(`row-${m.slot}`)}><MoveRow m={m} on={openMove === m.slot} flip={() => { setOpenMove(openMove === m.slot ? null : m.slot); if (openMove !== m.slot) reach(`row-${m.slot}`, `row-${m.slot}`, true); }} {...p} /></View>)}
          {session.gaps.map((g) => <Txt key={g} tone="soft">{g}</Txt>)}
        </View>
      ) : <Stages {...p} />}
    </View>
  );
}

const sentence = (x: string) => x[0].toUpperCase() + x.slice(1);
function MoveRow({ m, on, flip, answers, change, open }: ScreenProps & { m: Move; on: boolean; flip: () => void }) {
  const { tone: c, still, large } = useSetting(), others = optionsFor(answers, m.slot), last = m.sets[m.sets.length - 1];
  return (
    <View style={[st.move, st.edged, { backgroundColor: c.rest, borderColor: c.line }]}>
      <Pressable testID={`on12-move-${m.slot}`} accessibilityRole="button" aria-expanded={on} onPress={flip} style={({ pressed }) => [st.moveHead, pressed && { backgroundColor: c.press }]}>
        {hasFigure(m.figure) && !large ? <View style={st.thumb}><Still move={m.figure} middle age={personFor(m.slot)} label="" /></View> : null}
        <View style={st.fill}><Txt role="strong">{m.name}</Txt><Txt role="small" tone="soft">{`${m.sets.length} sets: ${m.sets.map((x) => x.reps).join(', ')}. ${sentence(weightText(answers, last.kg, m.loaded))}`}</Txt></View>
        <Icon name={on ? 'chevron-up' : 'chevron-down'} size="inline" color={c.soft} />
      </Pressable>
      {on ? (
        <Unfold still={still}>
          <View style={st.moveOpen}>
            <Sourced text={m.source ? m.why : `${m.why} This is form’s own choice.`} source={m.source} open={open} />
            {hasFigure(m.figure) ? <Person id={m.figure} name={m.name} playing low still={still} open={open} slot={m.slot} /> : <Txt role="small" tone="soft">There is no moving figure for this one yet.</Txt>}
            <View style={st.stack4}>{m.cues.map((cue) => <Txt key={cue}>{cue}</Txt>)}</View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.sideScroll}>
              {m.sets.map((x, i) => <View key={i} style={[st.setPill, { backgroundColor: c.chosenSoft }]}><Txt role="small" tone="soft">{`Set ${i + 1}`}</Txt><Txt role="small" strong>{`${x.reps} × ${weightText(answers, x.kg, m.loaded)}`}</Txt></View>)}
            </ScrollView>
            {others.length > 1 ? (
              <View style={st.stack8}><Txt role="small" tone="soft">Choose another movement</Txt>
                <View style={st.wrap}>{others.map((o) => <Chip key={o.id} multi={false} testID={`on12-swap-${o.id}`} title={o.name} on={o.id === m.id} onPress={() => { if (o.id !== m.id) change({ swaps: { ...answers.swaps, [m.slot]: o.id } }, `${o.name} instead of ${m.name.toLowerCase()}.`); }} />)}</View></View>
            ) : null}
          </View>
        </Unfold>
      ) : null}
    </View>
  );
}

type Stage = { kind: string; title: string; text: string; source: SourceId | null; from: number; to: number };
const STAGE_TEXT: Record<string, { title: string; text: (a: Answers) => string; source: SourceId | null }> = {
  learn: { title: 'Learn', text: (a) => (a.areas.length ? `Light, with a check on your ${areaWords(a.areas)} after each session.` : 'Light on purpose, while you find your way in.'), source: null },
  add: { title: 'Add', text: (a) => (hasWeights(a) ? 'A little more weight when a set leaves you with plenty to spare.' : 'A few more repetitions when a set leaves you with plenty to spare.'), source: 'failure' },
  ease: { title: 'Easier', text: () => 'One shorter week, so tiredness does not pile up. This is form’s own rule.', source: null },
  build: { title: 'Build', text: (a) => (a.experience === 'new' ? 'The same movements with more in them. Expect it to stay challenging.' : 'More weight or another set. Expect it to stay challenging.'), source: 'spread' },
  missed: { title: 'Missed', text: () => 'A gap, not a penalty. The next week repeats the last one you did.', source: 'layoff' },
};
function Stages({ weeks, answers, local, setLocal, setSelected, open }: ScreenProps) {
  const { tone: c } = useSetting(), stages = weeks.reduce<Stage[]>((list, w) => {
    const last = list[list.length - 1]; if (last?.kind === w.kind) { last.to = w.n; return list; }
    const t = STAGE_TEXT[w.kind]; return [...list, { kind: w.kind, title: t.title, text: t.text(answers), source: t.source, from: w.n, to: w.n }];
  }, []);
  return (
    <View style={st.stack8}>
      {stages.map((s) => {
        const on = local.stage?.[0] === s.from;
        return (
          <Pressable key={s.from} testID={`on12-stage-${s.from}`} accessibilityRole="button" aria-selected={on} onPress={() => { setSelected(null); setLocal((l) => ({ ...l, stage: on ? null : [s.from, s.to] })); }} style={({ pressed }) => [st.move, st.moveHead, st.edged, { backgroundColor: on ? c.chosenSoft : pressed ? c.press : c.rest, borderColor: c.line }]}>
            <View style={st.fill}><Txt role="strong">{`${s.title}, ${s.from === s.to ? `week ${s.from}` : `weeks ${s.from} to ${s.to}`}`}</Txt><Txt role="small" tone="soft">{s.text}</Txt></View>
            {s.source ? <Help label={`About ${s.title.toLowerCase()}`} onPress={() => { if (s.source) open(`source-${s.source}`); }} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- keeping it, and starting ---------------- */

function SaveScreen({ answers, next }: ScreenProps) {
  const [said, setSaid] = useState<string | null>(null), [keepCare, setKeepCare] = useState(false), care = answers.areas.length > 0 || answers.condition === 'yes', { tone: c } = useSetting();
  return (
    <View style={st.stack16}>
      <Title sub="An account keeps your plan and your history. Until you make one, your answers stay on this phone.">Keep your plan</Title>
      {care ? (
        <Pressable testID="on12-consent" accessibilityRole="checkbox" aria-checked={keepCare} onPress={() => setKeepCare(!keepCare)} style={[st.choice, st.edged, { backgroundColor: c.rest, borderColor: c.line }]}>
          <View style={st.fill}><Txt role="strong">Save my health answers too</Txt><Txt role="small" tone="soft">Used only to adapt your plan. Without them, form asks again next time.</Txt></View>
          <View style={[st.box, { borderColor: c.action, backgroundColor: keepCare ? c.action : c.rest }]}>{keepCare ? <Icon name="check" size="status" color={c.onAction} /> : null}</View>
        </Pressable>
      ) : null}
      <View style={st.stack8}>
        <Button testID="on12-apple" label="Continue with Apple" onPress={() => setSaid('Sign in with Apple would open here. This is a preview, so nothing is created.')} />
        <Button testID="on12-email" label="Continue with email" onPress={() => setSaid('Email sign-up would open here. This is a preview, so nothing is created.')} />
        <Button quiet testID="on12-next" label={said ? 'Continue' : 'Not now, continue without an account'} onPress={next} />
      </View>
      {said ? <Txt tone="soft" live>{said}</Txt> : null}
      <Txt role="small" tone="soft">form gives general guidance for adults. It does not diagnose, treat or replace a clinician.</Txt>
    </View>
  );
}

function ReadyScreen({ answers, open, finished }: ScreenProps) {
  const first = answers.days[0], second = answers.days[1] ?? first, check = needsCheck(answers), life = GOAL_LIFE[answers.goal ?? 'floor'];
  if (finished) return (
    <View style={st.stack12}>
      <Txt role="display" header>Week 1 has begun</Txt>
      <Txt role="lead" tone="soft">{`One session done.${second === undefined ? '' : ` ${DAY_NAME[second]} is next on your plan.`} Some soreness until then is common.`}</Txt>
      <Txt tone="soft">{life[0]}</Txt>
    </View>
  );
  return (
    <View style={st.stack12}>
      <Txt role="display" header>{check ? 'Your plan is kept until you are cleared' : 'Week 1 starts when you do'}</Txt>
      <Txt role="lead" tone="soft">{check ? 'Speak with a clinician first. The path begins on the day you do, not before.' : `Today, or ${first === undefined ? 'on a day you choose' : `on ${DAY_NAME[first]}`}. The first session is light, and it is mostly learning.`}</Txt>
      <Sourced text={`Around week 12. ${life[2]}`} source="spread" open={open} />
    </View>
  );
}

const LEFT: readonly { id: Left; title: string }[] = [{ id: 0, title: 'None' }, { id: 1, title: '1 or 2' }, { id: 2, title: '3 or more' }];
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** One movement at a time: how it looks, the set at hand, and after it one question that moves the next one. */
function WorkoutScreen({ answers, open, workout: w, setWorkout, finished }: ScreenProps) {
  const { tone: c, still, short, large } = useSetting(), { height } = useWindowDimensions(), { moves } = firstSession(answers), [now, setNow] = useState(0);
  useEffect(() => { if (w.since === null) return undefined; const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, [w.since]);
  if (finished) return <Finished answers={answers} open={open} workout={w} />;
  const m = moves[w.move], logs = w.logs[w.move], over = moveDone(m, logs), last = logs[logs.length - 1], resting = w.since === null && last !== undefined, asking = resting && last.left === null;
  const count = (kind: 'reps' | 'kg', text: string, by: (d: 1 | -1) => void) => (
    <View style={st.counter}>
      <Pressable testID={`on12-${kind}-less`} accessibilityRole="button" accessibilityLabel={kind === 'reps' ? 'One repetition fewer' : 'Lighter'} onPress={() => by(-1)} style={({ pressed }) => [st.stepBtn, st.edged, { backgroundColor: pressed ? c.press : c.rest, borderColor: c.line }]}><Icon name="minus" size="inline" color={c.ink} /></Pressable>
      <Txt strong testID={`on12-${kind}`}>{text}</Txt>
      <Pressable testID={`on12-${kind}-more`} accessibilityRole="button" accessibilityLabel={kind === 'reps' ? 'One repetition more' : 'Heavier'} onPress={() => by(1)} style={({ pressed }) => [st.stepBtn, st.edged, { backgroundColor: pressed ? c.press : c.rest, borderColor: c.line }]}><Icon name="plus" size="inline" color={c.ink} /></Pressable>
    </View>
  );
  return (
    <View style={st.stack12}>
      <View style={st.wrapRow}><Txt role="small" tone="soft">{`Movement ${w.move + 1} of ${moves.length}`}</Txt><Txt role="strong" testID="on12-clock">{w.since === null ? (logs.length ? 'Resting' : 'Not started') : clock(Math.max(0, Math.floor((now - w.since) / 1000)))}</Txt></View>
      <Txt role="title" header>{m.name}</Txt>
      {hasFigure(m.figure) ? <Person id={m.figure} name={m.name} playing tiny={short} tall={height >= K.roomyFrom && !large} still={still} open={open} slot={m.slot} /> : null}
      <Txt>{m.cues.join(' ')}</Txt>
      <View style={st.wrap}>{m.sets.map((x, i) => { const l = logs[i], at = i === logs.length; return <View key={i} style={[st.setPill, { backgroundColor: l ? c.chosen : c.chosenSoft }]}><Txt role="small" strong color={l ? c.onChosen : c.ink}>{l ? `${l.reps} × ${weightText(answers, l.kg, m.loaded)}` : `Set ${i + 1}: ${at ? w.next.reps : x.reps}`}</Txt></View>; })}
        {resting && w.before ? <Pressable testID="on12-unlog" accessibilityRole="button" accessibilityLabel="Undo the last set" onPress={() => setWorkout(undo(w))} style={({ pressed }) => [st.undo, { backgroundColor: pressed ? c.press : c.help }]}><Icon name="undo-2" size="status" color={c.onHelp} /><Txt role="small" strong color={c.onHelp}>Undo</Txt></Pressable> : null}
      </View>
      {asking ? (
        <View style={st.stack8}><Txt role="strong">How many more could you have done?</Txt><Segments testID="on12-left" label="Repetitions left" value={last.left} onChange={(left) => setWorkout(answer(answers, moves, w, left))} options={LEFT} /></View>
      ) : (
        <>
          {w.said ? <Txt live testID="on12-said">{w.said}</Txt> : null}
          {over ? null : <View style={st.counters}>
            {count('reps', `${w.next.reps} reps`, (d) => setWorkout(adjust(w, { reps: Math.max(1, w.next.reps + d) })))}
            {w.next.kg === null ? null : count('kg', weightText(answers, w.next.kg, m.loaded), (d) => setWorkout(adjust(w, { kg: stepKg(answers, w.next.kg ?? 0, m.loaded, d) })))}
          </View>}
        </>
      )}
    </View>
  );
}
function WorkoutFoot({ answers, workout: w, setWorkout, finished, go }: Pick<ScreenProps, 'answers' | 'workout' | 'setWorkout' | 'finished' | 'go'>) {
  if (finished) return <Button testID="on12-next" label="See week 1 on your path" onPress={() => go('ready')} />;
  const { moves } = firstSession(answers), m = moves[w.move], done = w.logs[w.move].length;
  if (allDone(moves, w)) return <Button testID="on12-set" label="Finish the session" onPress={() => setWorkout({ ...w, closed: true })} />;
  if (moveDone(m, w.logs[w.move])) { const to = onward(moves, w); return <Button testID="on12-set" label={`Next: ${moves[to.move].name.toLowerCase()}`} onPress={() => setWorkout(to)} />; }
  return <Button testID="on12-set" label={w.since === null ? `Start set ${done + 1}` : `Log ${w.next.reps} reps, ${weightText(answers, w.next.kg, m.loaded)}`} onPress={() => setWorkout(w.since === null ? start(w, Date.now()) : log(moves, w))} />;
}
const FELT = [{ id: 'fine', title: 'No different' }, { id: 'sore', title: 'A little sore' }, { id: 'worse', title: 'Worse' }] as const;
function Finished({ answers, open, workout }: { answers: Answers; open: (id: DrawerId) => void; workout: Workout }) {
  const [felt, setFelt] = useState<(typeof FELT)[number]['id'] | null>(null), words = areaWords(answers.areas), { moves } = firstSession(answers), sets = workout.logs.reduce((n, l) => n + l.length, 0);
  return (
    <View style={st.stack16}>
      <Title sub={`${sets} sets logged. Some soreness over the next day or two is common.`}>Your first session is done</Title>
      {words ? (
        <View style={st.stack8}>
          <Txt role="strong">{`How did your ${words} feel?`}</Txt>
          <Segments testID="on12-felt" label="How it felt" value={felt} onChange={setFelt} options={FELT} />
          {felt === 'worse' ? <Notice title="Let’s get that checked first"><Txt>{`Leave out movements that load your ${words}, and speak with a clinician before the next session.`}</Txt><Button quiet label="When to get urgent care" onPress={() => open('urgent')} /></Notice>
            : felt ? <Txt tone="soft">{felt === 'sore' ? 'That can happen with new movements. We will ask again after the next session, for the first four weeks.' : 'Good to know. We will ask again after each session, for the first four weeks.'}</Txt> : null}
        </View>
      ) : null}
      <View style={st.stack12}>
        {moves.map((m, i) => <View key={m.id} style={st.between}><Txt strong style={st.fill}>{m.name}</Txt><Txt tone="soft">{`${workout.logs[i].map((l) => l.reps).join(', ')} × ${weightText(answers, workout.logs[i][workout.logs[i].length - 1]?.kg ?? null, m.loaded)}`}</Txt></View>)}
      </View>
    </View>
  );
}
