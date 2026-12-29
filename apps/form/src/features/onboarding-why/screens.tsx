// The question screens of ON19. Each one is a question on paper and, under it, the two plans side by side.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AGES, BEFORE, buildPlan, CARE, DAYS, daysPhrase, doneBy, FEELS, FIXED_PLAN, fixedWeeks, formWeeks, GEAR, gentler, GOALS, MINUTES, nextSet, orderFor, pickVariant, PATTERN_NAME, PATTERN_SHORT, startLoad, STARTS,
  toggle, toggleGear, toggleGoal, variant, WEEKS, type Answers, type Feel, type PatternId, type ScreenId, type WeekRow, type Worsening,
} from './model';
import { factOf, type FactId } from './facts';
import { Arrive, Bar, Split, Travel } from './Split';
import { palettes, size as Z, space as S, type as TYPE, type LookId } from './tokens';
import { Button, Choices, Info, Source, T, Title, useField, useSource, useUi } from './ui';

export type ScreenProps = { a: Answers; /** Saves an answer. The one before it stays one tap away. */ set: (patch: Partial<Answers>) => void; undo: () => void; canUndo: boolean; go: (screen: ScreenId) => void };

/** The question on paper, with the two plans under it taking the rest of the height. */
function Ask({ title, lead, info, children }: { title: string; lead?: string; info?: ReactNode; children?: ReactNode }) {
  const { c } = useUi();
  return (
    <View style={[s.ask, { backgroundColor: c.paper }]}>
      <View style={s.titleRow}><Title style={s.shrink}>{title}</Title>{info ? <View style={s.titleInfo}>{info}</View> : null}</View>
      {lead ? <T tone="soft">{lead}</T> : null}
      {children}
    </View>
  );
}
const Line = ({ children }: { children: string }) => <T role="body">{children}</T>;

/* ---------------- welcome: the difference, before any question ---------------- */

export function Welcome({ missed: first = 2 }: { missed?: number | null }) {
  const { openSheet, calm, c } = useUi(), [missed, setMissed] = useState<number | null>(calm ? first : null), [mine, setMine] = useState(false), pick = (i: number) => setMissed((m) => (m === i ? null : i)), tap = (i: number) => { setMine(true); pick(i); };
  // It opens on a plan that is going well, then week 3 goes missing, so the difference is seen before anything is read.
  useEffect(() => { if (calm || mine) return undefined; const wait = setTimeout(() => setMissed(first), 1100); return () => clearTimeout(wait); }, [calm, mine, first]);
  return (
    <>
      <View style={[s.ask, { backgroundColor: c.paper }]}>
        <T role="display" accessibilityRole="header">Why this, and not another?</T>
        <T>You’ve probably tried a plan or an app before. Here, every answer shows you both, side by side.</T>
        <T role="strong">{missed === null ? 'Tap a week you’d have to miss.' : `Away in week ${missed + 1}. Tap any week to try it.`}</T>
      </View>
      <Split open prompt="" undo={mine && missed !== null} onUndo={() => setMissed(null)}
        fixed={<><Weeks rows={fixedWeeks(missed)} missed={missed} onPick={tap} side="fixed" /><T role="small" tone="soft">{missed === null ? 'Five pounds more every week.' : 'The page keeps going, so you come back to a jump.'}</T></>}
        form={<><Weeks rows={formWeeks(missed)} missed={missed} onPick={tap} side="form" />
          <Arrive k={String(missed)}><T role="small">{missed === null ? 'The same, while things go to plan.' : 'The work waits for you, and the first week back is lighter.'}</T></Arrive>
          <Pressable testID="why-welcome-source" accessibilityRole="button" onPress={() => openSheet({ title: 'What a break does', body: <Source id="break" /> })} style={({ pressed }) => pressed && s.faded}><T role="smallStrong" tone="light" style={s.underline}>What studies say about breaks</T></Pressable></>} />
    </>
  );
}

function Weeks({ rows, missed, onPick, side }: { rows: readonly WeekRow[]; missed: number | null; onPick: (i: number) => void; side: 'fixed' | 'form' }) {
  const { c, scale } = useUi(), field = useField(), top = 45;
  return (
    <View>
      {rows.slice(0, WEEKS).map((row, i) => {
        const away = i === missed, load = row.load ? `${row.load} lb` : '';
        return (
          <Pressable key={i} testID={`why-week-${side}-${i + 1}`} accessibilityRole="button" accessibilityLabel={`${side === 'form' ? 'Form' : 'Fixed plan'}, week ${i + 1}. ${away && side === 'form' ? 'Away' : `${load}${row.note ? `, ${row.note}` : ''}`}. Tap to miss this week.`} onPress={() => onPick(i)}
            style={({ pressed }) => [s.week, { minHeight: Z.target * Math.min(scale, 1.4) }, pressed && s.faded]}>
            <View style={s.between}>
              <T role="small" tone={away ? 'soft' : 'ink'}>{`Week ${i + 1}`}</T>
              <T role="smallStrong" tone={away ? 'soft' : row.note ? 'light' : 'ink'}>{away ? (side === 'form' ? 'away' : 'missed') : load}</T>
            </View>
            <Bar share={away ? 0 : row.load / top} moves={side === 'form'} color={field ? (row.note && !away ? c.light : c.onField) : c.soft} track={field ? c.fieldTrack : c.track} />
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- what got in the way ---------------- */

export function Before({ a, set, undo, canUndo }: ScreenProps) {
  const it = BEFORE.find((b) => b.id === a.before);
  return (
    <>
      <Ask title="What got in the way?"><Choices label="What got in the way" testID="why-before" options={BEFORE} selected={a.before ? [a.before] : []} onPick={(before) => set({ before })} /></Ask>
      <Split open={!!it} prompt="Answer, and Form’s side opens here." undo={canUndo} onUndo={undo}
        fixed={it ? <Line>{it.fixed}</Line> : <Line>Three workouts a week for twelve weeks. It’s already written, whatever you answer.</Line>}
        form={it ? <Arrive k={it.id} style={s.gap}><T role="strong">{it.form}</T><T>{it.why}</T><Source id={it.fact} short={SHORT[it.fact]} /></Arrive> : null} />
    </>
  );
}
/** Shorter ways to say a finding beside the plans. The whole sentence, its source and its limit open on a tap. */
const SHORT: Partial<Record<FactId, string>> = {
  break: 'After 10 weeks off, people regained their strength quickly.', notToFailure: 'Stopping one or two reps short grew thigh muscle about as much, over eight weeks.', harm: 'Across 378 trials, exercise did not raise the risk of serious harm.',
  weeklyMinutes: '30 to 60 minutes a week is linked to a lower risk of early death.', enjoyment: 'Enjoyment best predicted who was still training after a year.', overview: 'Training improved strength, power, balance and walking speed in healthy adults.',
  someCounts: 'Some activity was linked to a lower risk of death than none.', twoDays: 'The WHO recommends all major muscle groups, at least two days a week.', habit: 'New habits took 18 to 254 days to settle. Missing one day didn’t set people back.',
  over50: 'Adults 50 and over got 24 to 33% stronger, mostly in supervised programs.', range: 'Resistance training improved range of motion about as much as stretching.', firstYear: 'One weekly session built strength over a year, in gym records.',
  spread: 'On one 12-week program, strength gains ran from 0% to 250%.', joints: 'Guidelines name exercise as core care for knee and hip osteoarthritis.',
};

/* ---------------- what it is for ---------------- */

const ROW = 34;
export function Want({ a, set, undo, canUndo }: ScreenProps) {
  const { scale } = useUi(), goals = a.goals.map((id) => GOALS.find((g) => g.id === id)!), goal = goals[goals.length - 1], order = orderFor(a.goals).slice(0, 5), row = ROW * scale;
  const leads = new Set<PatternId>(goals.map((g) => g.lead));
  return (
    <>
      <Ask title="What should it help with?" lead="Choose one or two."><Choices multi label="What it should help with" testID="why-goal" options={GOALS} selected={a.goals} onPick={(id) => set({ goals: toggleGoal(a.goals, id) })} /></Ask>
      <Split open={!!goal} prompt="Choose, and watch the order of the workout change." undo={canUndo} onUndo={undo}
        fixed={<><View>{FIXED_PLAN.items.slice(0, 5).map((x) => <View key={x.pattern} style={{ height: row, justifyContent: 'center' }}><T>{PATTERN_SHORT[x.pattern]}</T></View>)}</View>{goal ? <T role="small" tone="soft">This order, whatever you’re here for.</T> : null}</>}
        form={goal ? (
          <>
            <View style={{ height: row * order.length }}>
              {orderFor([]).filter((p) => order.includes(p)).map((p) => <Travel key={p} to={order.indexOf(p) * row} style={{ height: row, justifyContent: 'center' }}><T role={leads.has(p) ? 'strong' : 'body'} tone={leads.has(p) ? 'light' : 'ink'} numberOfLines={1}>{`${PATTERN_SHORT[p]}${leads.has(p) ? ', while fresh' : ''}`}</T></Travel>)}
            </View>
            <Arrive k={goal.id} style={s.gap}>
              <View style={s.tight}><T role="smallStrong" tone="light">What that can look like</T><T>{goal.life}</T></View>
              <T>{goal.when}</T>
              <Source id={goal.fact} short={SHORT[goal.fact]} />
            </Arrive>
          </>
        ) : null} />
    </>
  );
}

/* ---------------- what to expect ---------------- */

type Stage = 'first' | 'weeks' | 'months' | 'year';
const STAGES: readonly { id: Stage; label: string }[] = [{ id: 'first', label: 'Day 1' }, { id: 'weeks', label: 'Week 3' }, { id: 'months', label: 'Month 2' }, { id: 'year', label: 'Year 1' }];
const YEAR: Record<'any' | '35' | '50' | '65', { figure: string; say: string; fact: FactId }> = {
  any: { figure: '0 to 250%', say: 'stronger after 12 weeks on one shared program. That is how much people differ.', fact: 'spread' },
  35: { figure: '30 to 50%', say: 'more strength in a first year of one short session a week, in gym records of adults averaging 48.', fact: 'firstYear' },
  50: { figure: '24 to 33%', say: 'stronger, in pooled trials of adults 50 and over. Most were supervised.', fact: 'over50' },
  65: { figure: 'Over 85', say: 'and still gaining as well as 65 to 75-year-olds, in a supervised 12-week program.', fact: 'over65' },
};
export function Expect({ a, set }: ScreenProps) {
  const [stage, setStage] = useState<Stage>('first'), year = YEAR[a.age ?? 'any'], goal = GOALS.find((g) => g.id === a.goals[0]) ?? GOALS[0];
  const say: Record<Stage, { fixed: string; form: string; fact: FactId }> = {
    first: { fixed: '3 sets of 10. Nothing about how it will feel.', form: 'A bit awkward, and lighter than you expect. Being sore for a day or two afterwards is common.', fact: 'harm' },
    weeks: { fixed: 'Add 5 pounds.', form: 'The movements start to feel familiar. That tends to come before anything you can see. If you miss this week, that’s fine.', fact: 'habit' },
    months: { fixed: 'Add 5 pounds. Four weeks left.', form: 'For many people a routine settles somewhere around here. For others it takes much longer, and that is ordinary.', fact: 'habit' },
    year: { fixed: 'Nothing. It ended at week 12.', form: '', fact: year.fact },
  };
  const it = say[stage], day = stage === 'first' ? 'Nothing yet, apart from knowing you did it.' : goal.notice[stage];
  const everyday = <View style={s.tight}><T role="smallStrong" tone="light">In an ordinary day</T><T>{day}</T></View>;
  return (
    <>
      <Ask title="What to expect, honestly" info={<Info title="Where these numbers come from"><T>They come from published studies of other people. They are not results of Form and not a promise from us.</T><T>People differ a lot. On one shared 12-week program, strength gains ran from none at all to 250%.</T></Info>}>
        <Choices fill label="When" testID="why-stage" options={STAGES} selected={[stage]} onPick={setStage} />
        <View style={s.tight}>
          <View style={s.inline}><T role="small" tone="soft" style={s.shrink}>Your age, to show studies near it</T><Info title="Why we ask your age"><T>Only to choose which studies you see here, and nothing else. You can leave it blank.</T><T>We don’t ask for height or weight, because nothing in your first plan uses them.</T></Info></View>
          <Choices fill label="Your age, optional" testID="why-age" options={AGES} selected={a.age ? [a.age] : []} onPick={(age) => { set({ age: a.age === age ? null : age }); setStage('year'); }} />
        </View>
      </Ask>
      <Split open prompt="" fixed={<Line>{it.fixed}</Line>}
        form={stage === 'year'
          ? <Arrive k={`y${a.age}`} style={s.gap}><View style={s.tight}><T role="title" tone="light">{year.figure}</T><T>{year.say}</T></View>{everyday}<Source id={year.fact} short="From studies, not a promise from Form. Nobody can say where you’ll land." /></Arrive>
          : <Arrive k={stage} style={s.gap}><T role="strong">{it.form}</T>{everyday}<Source id={it.fact} short={stage === 'first' ? 'In 378 trials, minor complaints were somewhat more common. Serious harm was not.' : SHORT[it.fact]} /></Arrive>} />
    </>
  );
}

/* ---------------- experience, and how a set felt ---------------- */

export function Start({ a, set }: ScreenProps) {
  const [feel, setFeel] = useState<Feel | null>(null), load = startLoad(a.start), next = nextSet(load, feel);
  return (
    <>
      <Ask title="How much lifting have you done?"><Choices fill label="Experience" testID="why-start" options={STARTS} selected={a.start ? [a.start] : []} onPick={(start) => { set({ start }); setFeel(null); }} /></Ask>
      <Split open={!!a.start} prompt="Answer, and Form’s side shows where you’d begin." undo={feel !== null} onUndo={() => setFeel(null)}
        fixed={<View style={s.gap}>{[1, 2, 3].map((n) => <SetLine key={n} n={n} load={20} reps={10} />)}<T role="small" tone="soft">The same for everyone, however the first one felt.</T></View>}
        form={(
          <View style={s.gap}>
            <SetLine n={1} load={load} reps={10} moves />
            <View style={s.tight}><T role="smallStrong" tone="light">Say that felt</T><Feels value={feel} onPick={setFeel} /></View>
            <SetLine n={2} load={next.load ?? 0} reps={next.reps} moves waiting={!feel} />
            <Arrive k={String(feel)} style={s.gap}><T>{feel ? next.say : 'Tap one. Set 2 follows your answer.'}</T>{feel ? <Source id="notToFailure" short={SHORT.notToFailure} /> : null}</Arrive>
          </View>
        )} />
    </>
  );
}
function Feels({ value, onPick }: { value: Feel | null; onPick: (f: Feel) => void }) {
  return <Choices label="How the first set felt" testID="why-feel" options={FEELS} selected={value ? [value] : []} onPick={onPick} />;
}
function SetLine({ n, load, reps, moves, waiting }: { n: number; load: number; reps: number; moves?: boolean; waiting?: boolean }) {
  const { c } = useUi(), field = useField();
  return (
    <View style={[s.setLine, waiting && s.faded]}>
      <View style={s.between}><T role="small" tone="soft">{`Set ${n}`}</T><T role="strong">{`${load} lb × ${reps}`}</T></View>
      <Bar share={load / 30} moves={moves} color={field ? c.light : c.soft} track={field ? c.fieldTrack : c.track} />
    </View>
  );
}

/* ---------------- the week and the clock ---------------- */

export function Week({ a, set, undo, canUndo }: ScreenProps) {
  const { c, scale } = useUi(), minutes = a.minutes, plan = buildPlan({ ...a, place: a.place ?? 'home', gear: a.gear.length ? a.gear : ['dumbbells'] }), open = !!minutes;
  const fixed = FIXED_PLAN.items.map((x) => ({ name: x.name, minutes: FIXED_PLAN.perItem })), mine = plan.items.map((x) => ({ name: PATTERN_SHORT[x.pattern], minutes: x.minutes }));
  const done = minutes ? doneBy(fixed, minutes) : fixed.length, days = a.days.length, clash = days ? FIXED_PLAN.days.filter((d) => !a.days.includes(d)).length : 0;
  return (
    <>
      <Ask title="When could you train, and how long?">
        <View style={s.days} accessibilityLabel="Training days">
          {DAYS.map((d) => { const on = a.days.includes(d.id); return (
            <Pressable key={d.id} testID={`why-day-${d.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={d.name} onPress={() => set({ days: DAYS.map((x) => x.id).filter((x) => (x === d.id ? !on : a.days.includes(x))) })}
              style={({ pressed }) => [s.day, { backgroundColor: on ? c.green : pressed ? c.pressed : c.quiet }]}><T role="strong" color={on ? c.onGreen : c.ink}>{d.short}</T></Pressable>
          ); })}
        </View>
        <Choices fill label="Minutes for a workout" testID="why-minutes" options={MINUTES.map((m) => ({ id: String(m), label: `${m} min` }))} selected={minutes ? [String(minutes)] : []} onPick={(m) => set({ minutes: Number(m) as Answers['minutes'] })} />
      </Ask>
      <Split open={open} prompt="Choose how long you have." undo={canUndo} onUndo={undo}
        fixed={<><View style={s.tight}><T role="strong">Mon, Wed, Fri</T><T role="small" tone="soft">{open && done < fixed.length ? `At ${minutes} minutes: ${done} of ${fixed.length} done` : clash ? `${clash} of 3 aren’t your days` : 'About 45 minutes'}</T></View><Clock blocks={fixed} until={minutes} scale={scale} /></>}
        form={open ? <><View style={s.tight}><T role="strong">{days ? daysPhrase(a.days) : 'Your days'}</T><T role="small">{`${plan.items.length} of ${plan.items.length} done, ${plan.minutes} minutes`}</T></View>
          <Clock blocks={mine} until={minutes} scale={scale} moves />
          <Arrive k={`${minutes}-${days}`}><T role="small">{minutes === 60 ? 'You have more time than this needs. We don’t pad it.' : minutes === 20 ? 'Fewer exercises, each one finished. Not half a workout.' : 'The whole body fits inside your time.'}</T></Arrive>
          {days === 1 ? <Source id="firstYear" short="One day counts. In gym records, one weekly session built strength over a year." /> : <Source id="twoDays" short={SHORT.twoDays} />}</> : null} />
    </>
  );
}
/** One workout as time: each exercise as tall as it takes, and a line where your time is up. */
function Clock({ blocks, until, scale, moves }: { blocks: readonly { name: string; minutes: number }[]; until: number | null; scale: number; moves?: boolean }) {
  const { c } = useUi(), field = useField(), px = Z.perMinute * scale; let at = 0;
  const total = blocks.reduce((n, b) => n + b.minutes, 0), cut = until !== null && until < total;
  return (
    <View style={{ height: total * px }}>
      {blocks.map((b, i) => {
        const from = at; at += b.minutes; const out = until !== null && at > until;
        // Where time runs out inside an exercise, its name keeps clear of the line.
        const into = cut && until > from && until < at ? (until - from) / b.minutes : null;
        const box = <View style={[s.block, { height: b.minutes * px - 3, backgroundColor: field ? c.fieldRaised : out ? c.clear : c.quiet, borderColor: out ? c.track : 'transparent' }, into !== null && { justifyContent: into > 0.5 ? 'flex-start' : 'flex-end' }]}><T role="small" tone={out ? 'soft' : 'ink'} numberOfLines={1}>{b.name}</T></View>;
        return moves ? <Travel key={i} to={from * px}>{box}</Travel> : <View key={i} style={[s.at, { top: from * px }]}>{box}</View>;
      })}
      {cut ? <View pointerEvents="none" style={[s.cut, { top: until * px - 2, backgroundColor: c.ink }]} /> : null}
    </View>
  );
}

/* ---------------- how a study becomes a choice ---------------- */

type Rule = { id: string; label: string; fixed: string; rule: string; plan: (a: Answers) => string; fact: FactId };
const RULES: readonly Rule[] = [
  { id: 'days', label: 'Days', fixed: 'Monday, Wednesday, Friday. No reason given.', rule: 'Every big muscle group, on two days or more when you can.', plan: (a) => (a.days.length === 1 ? 'You chose one day, so it covers the whole body. A second is offered, not demanded.' : `Whole body on ${a.days.length ? daysPhrase(a.days) : 'each of your days'}, not one part a day.`), fact: 'twoDays' },
  { id: 'effort', label: 'Effort', fixed: '3 sets of 10.', rule: 'Stop with one or two good reps left.', plan: () => 'Form asks how each set felt, and eases off when you say “hard”.', fact: 'notToFailure' },
  { id: 'range', label: 'Range', fixed: 'The name of the exercise.', rule: 'Slow, and as full a range as is comfortable.', plan: () => 'Each movement is shown at that pace before you do it.', fact: 'range' },
  { id: 'break', label: 'Breaks', fixed: 'The next page.', rule: 'Start a step lighter and build back.', plan: () => 'Miss a week, and the plan waits. You never repeat from the beginning.', fact: 'break' },
];
export function Proof({ a }: ScreenProps) {
  const [id, setId] = useState('days'), open = useSource(), r = RULES.find((x) => x.id === id)!, f = factOf(r.fact);
  return (
    <>
      <Ask title="How a study becomes a choice in your plan" lead="Form’s rules come from published research. Pick one and follow it."><Choices fill label="A rule in your plan" testID="why-rule" options={RULES} selected={[id]} onPick={setId} /></Ask>
      <Split open prompt="" fixed={<Line>{r.fixed}</Line>}
        form={<View style={s.gap}>
          {([['The study', SHORT[r.fact] ?? f.say], ['The rule we took from it', r.rule], ['In your plan', r.plan(a)]] as const).map(([head, text], i) => <Arrive key={head} k={id} order={i} style={s.tight}><T role="smallStrong" tone="light">{head}</T><T role={i === 2 ? 'strong' : 'body'}>{text}</T></Arrive>)}
          <Arrive k={id} order={3} style={s.tight}><T role="smallStrong" tone="light">What it can’t tell us</T><T>{f.limit}</T></Arrive>
          <Pressable testID="why-rule-source" accessibilityRole="button" accessibilityLabel="Open the source" onPress={() => open(r.fact)} style={({ pressed }) => [s.linkRow, pressed && s.faded]}><T role="smallStrong" tone="light" style={s.underline}>{`Open the source: ${f.kind.toLowerCase()}`}</T></Pressable>
        </View>} />
    </>
  );
}

/* ---------------- place and equipment ---------------- */

export function Place({ a, set, undo, canUndo }: ScreenProps) {
  const { scale } = useUi(), open = a.place === 'gym' || (a.place === 'home' && a.gear.length > 0), row = 58 * scale, bar = a.place === 'gym';
  return (
    <>
      <Ask title="Where, and with what?">
        <Choices fill label="Where" testID="why-place" options={[{ id: 'home', label: 'At home' }, { id: 'gym', label: 'At a gym' }]} selected={a.place ? [a.place] : []} onPick={(place) => set({ place })} />
        {a.place === 'home' ? <Choices fill multi label="What you have" testID="why-gear" options={GEAR} selected={a.gear} onPick={(id) => set({ gear: toggleGear(a.gear, id) })} /> : null}
      </Ask>
      <Split open={open} prompt={a.place === 'home' ? 'And what do you have there?' : 'Answer, and each movement finds its match here.'} undo={canUndo} onUndo={undo}
        fixed={<View>{FIXED_PLAN.items.map((x) => <View key={x.pattern} style={[s.pair, { height: row }]}><T role="strong" numberOfLines={1}>{x.name}</T><T role="small" tone="soft" numberOfLines={1}>{!x.needs ? 'bodyweight' : open && !bar ? `needs ${x.needs}` : x.needs}</T></View>)}</View>}
        form={open ? <><View>{FIXED_PLAN.items.map((x, i) => { const m = variant(pickVariant(x.pattern, a).id); return <Arrive key={x.pattern} k={m.id} order={i} style={[s.pair, { height: row }]}><T role="strong" numberOfLines={1}>{m.name}</T><T role="small" numberOfLines={1}>{m.tool}</T></Arrive>; })}</View>
          <T role="small">{bar && a.start !== 'regular' ? 'You can use the gym. We start with dumbbells there, and bring in the bar later.' : 'Same muscles, with what you have. If that changes, so does this.'}</T></> : null} />
    </>
  );
}

/* ---------------- anything to be careful with ---------------- */

const WORSE: readonly { id: Worsening; label: string }[] = [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }, { id: 'unsure', label: 'Not sure' }];
const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb',
];
export function Care({ a, set, undo, canUndo }: ScreenProps) {
  const { c, openSheet } = useUi(), answered = a.careState !== 'open' || a.care.length > 0, stop = a.worsening === 'yes' || a.worsening === 'unsure';
  const mine = FIXED_PLAN.items.map((x) => ({ x, ...pickVariant(x.pattern, a) })).filter((x) => x.eased), nouns = CARE.filter((x) => a.care.includes(x.id)).map((x) => x.noun).join(' or ');
  const urgent = () => openSheet({ title: 'Get help now', testID: 'why-urgent', body: <><T>Stop exercising and call 911 or go to an emergency department if you have any one of these:</T>{RED_FLAGS.map((f) => <View key={f} style={s.bullet}><T>•</T><T style={s.shrink}>{f}</T></View>)}<T tone="soft">Form can’t assess symptoms. If you’re unsure, contact a clinician.</T></> });
  return (
    <>
      <Ask title="Anything to be careful with?" lead="Old injuries, sore spots or surgeries. You can skip this." info={<Info title="Why we ask"><T>Only to choose gentler versions of the movements that load that area. This isn’t a diagnosis, and Form can’t assess symptoms.</T><T role="strong">Should you see a doctor first?</T><Source id="doctorFirst" /></Info>}>
        <Choices multi label="Areas" testID="why-care" options={CARE} selected={a.care} onPick={(id) => set({ care: toggle(a.care, id), careState: 'open', worsening: null })} />
        <Choices fill label="Or" testID="why-care-state" options={[{ id: 'none', label: 'Nothing to add' }, { id: 'skipped', label: 'I’d rather not say' }]} selected={a.careState === 'open' ? [] : [a.careState]} onPick={(careState) => set({ careState: careState as Answers['careState'], care: [], worsening: null })} />
        {a.care.length ? <View style={s.tight}><T role="strong">Is any of it new, severe or getting worse?</T><Choices fill label="New, severe or getting worse" testID="why-worse" options={WORSE} selected={a.worsening ? [a.worsening] : []} onPick={(worsening) => set({ worsening })} /></View> : null}
        {stop ? <View testID="why-care-notice" accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: c.notice }]}><T>{`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${nouns}.`}</T><Button kind="plain" label="When to get urgent care" onPress={urgent} testID="why-urgent-open" /></View> : null}
      </Ask>
      <Split open={answered} brings={!a.care.length} prompt="Choose any. Only the movements that load it will change." undo={canUndo} onUndo={undo}
        fixed={mine.length ? <View style={s.gap}>{mine.map(({ x }) => <View key={x.pattern} style={s.pairTall}><T role="strong">{x.name}</T><T role="small" tone="soft">No change</T></View>)}</View> : <Line>It doesn’t ask. A page can’t.</Line>}
        form={!answered ? null : mine.length
          ? <View style={s.gap}>{mine.map(({ x, id, eased, out }, i) => <Arrive key={x.pattern} k={`${id}${out}`} order={i} style={s.pairTall}><T role="strong" tone="light">{out ? 'Left out for now' : variant(id).name}</T><T role="small">{!out ? gentler(id, eased!) : stop ? 'Until a clinician has had a look.' : 'Your shoulders still work in the row.'}</T></Arrive>)}</View>
          : <Arrive k={a.careState} style={s.gap}><T role="strong">{a.careState === 'skipped' ? 'That’s fine. We’ll start gently either way.' : 'Good. Nothing changes for now.'}</T><T>If something bothers you later, tell Form. Only the movements that load it will change.</T></Arrive>} />
    </>
  );
}

/* ---------------- how it looks ---------------- */

export function Look() {
  const { look, setLook, scale, c } = useUi(), base = Math.min(1.2, Math.max(1, scale / (look === 'easier' ? 1.18 : 1)));
  const option = (id: LookId, name: string) => {
    const p = palettes[id], k = (id === 'easier' ? 1.22 : 1) * base, on = look === id, sized = (role: 'heading' | 'body' | 'strong') => ({ fontSize: TYPE[role].fontSize * k, lineHeight: TYPE[role].lineHeight * k });
    return (
      <Pressable testID={`why-look-${id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={name} onPress={() => setLook(id)} style={({ pressed }) => [s.shrink, s.gap, pressed && s.faded]}>
        <View style={[s.look, { backgroundColor: p.field, }]}>
          <T color={p.onField} role="heading" style={sized('heading')}>Chair squat</T>
          <T color={p.onFieldSoft} style={sized('body')}>2 sets of 10</T>
          <View style={[s.lookBar, { backgroundColor: p.fieldTrack }]}><View style={[s.lookFill, { backgroundColor: p.light }]} /></View>
          <T color={p.onField} style={[sized('body'), s.grow]}>The seat sets the depth, and you choose the seat.</T>
          <View style={[s.lookButton, { backgroundColor: p.light }]}><T role="strong" color={p.onLight} style={sized('strong')}>Log set</T></View>
        </View>
        <View style={s.lookFoot}><View style={[s.dot, { borderColor: c.green, backgroundColor: on ? c.green : 'transparent' }]}>{on ? <T role="smallStrong" color={c.onGreen}>✓</T> : null}</View><T role="strong" style={s.shrink}>{name}</T></View>
      </Pressable>
    );
  };
  return (
    <View style={[s.ask, s.sheet, { backgroundColor: c.paper }]}>
      <Title>Which is easier to read?</Title>
      <T tone="soft">Tap one. The whole app changes with it, and Aa at the top switches it from any screen.</T>
      <View style={[scale > 1.5 ? s.looksTall : s.looks, s.lookGrow]} accessibilityRole="radiogroup" accessibilityLabel="Look">{option('standard', 'Standard')}{option('easier', 'Easier to see')}</View>
      <T>{look === 'easier' ? 'Larger type, stronger contrast and no pale lettering. Your phone’s own text size adds to it.' : 'Regular type and softer tones. If your phone’s text is set larger, Form follows that too.'}</T>
    </View>
  );
}

/* ---------------- what Form won't do, and consent ---------------- */

export function Honest({ a, set }: ScreenProps) {
  const { c, openSheet } = useUi();
  return (
    <>
      <Ask title="Where Form isn’t the answer" />
      <Split open last={false} share={0.52} prompt=""
        fixed={<View style={s.gap}><T role="strong">Can suit you better if</T><T>You like every session set months ahead.</T><T>A trainer or physiotherapist already writes your plan.</T><T>You’re training for a competition.</T></View>}
        form={<View style={s.gap}><T role="strong">Form does not</T><T>Diagnose, treat or replace a clinician.</T><T>Know how you feel unless you tell it.</T><T>Promise a result by a date.</T><T>Have studies of its own. The research here tested training, not Form, and no guideline endorses us.</T></View>} />
      <View style={[s.consent, { backgroundColor: c.paper }]}>
        <Pressable testID="why-agree" accessibilityRole="checkbox" accessibilityState={{ checked: a.agreed }} accessibilityLabel="I understand Form is not medical care, and I’ll stop and get help if something feels wrong." onPress={() => set({ agreed: !a.agreed })} style={({ pressed }) => [s.agree, pressed && s.faded]}>
          <View style={[s.box, { borderColor: c.green, backgroundColor: a.agreed ? c.green : c.paper }]}>{a.agreed ? <T role="strong" color={c.onGreen} style={s.tick}>✓</T> : null}</View>
          <T style={s.shrink}>I understand Form is not medical care, and I’ll stop and get help if something feels wrong.</T>
        </Pressable>
        <T role="small" tone="soft">By continuing you agree to the <T role="smallStrong" tone="green" style={s.underline} accessibilityRole="link" onPress={() => openSheet({ title: 'Terms', body: 'The full Terms open here in the app. This is a preview: nothing you answer is saved or sent.' })}>Terms</T> and <T role="smallStrong" tone="green" style={s.underline} accessibilityRole="link" onPress={() => openSheet({ title: 'Privacy Policy', body: 'The full Privacy Policy opens here in the app. This is a preview: nothing you answer is saved or sent.' })}>Privacy Policy</T>.</T>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  shrink: { flex: 1 }, grow: { flexGrow: 1 }, faded: { opacity: 0.55 }, underline: { textDecorationLine: 'underline' }, gap: { gap: S.m }, tight: { gap: S.xs }, between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: S.xs },
  ask: { paddingHorizontal: Z.gutter, paddingTop: S.s, paddingBottom: S.l, gap: S.m }, titleRow: { flexDirection: 'row', gap: S.m }, titleInfo: { paddingTop: S.xs }, inline: { flexDirection: 'row', alignItems: 'center', gap: S.s },
  week: { justifyContent: 'center', gap: S.xs }, setLine: { gap: S.xs }, days: { flexDirection: 'row', justifyContent: 'space-between', gap: S.xs }, day: { flex: 1, maxWidth: Z.target, height: Z.target, borderRadius: Z.target / 2, alignItems: 'center', justifyContent: 'center' },
  block: { borderRadius: S.s, paddingHorizontal: S.s, justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed', overflow: 'hidden' }, at: { position: 'absolute', left: 0, right: 0 }, cut: { position: 'absolute', left: -S.xs, right: -S.l, height: 3, borderRadius: 2 },
  pair: { justifyContent: 'center' }, pairTall: { minHeight: Z.target, gap: S.hair }, linkRow: { minHeight: Z.target, justifyContent: 'center' }, bullet: { flexDirection: 'row', gap: S.s },
  notice: { borderRadius: Z.radius, padding: S.l, paddingBottom: S.xs, gap: S.xs, alignItems: 'flex-start' },
  looks: { flexDirection: 'row', gap: S.m }, looksTall: { gap: S.m }, look: { flex: 1, minHeight: 300, borderRadius: Z.turn - S.s, padding: S.l + S.hair, paddingTop: S.xl, gap: S.m }, lookButton: { minHeight: Z.target, borderRadius: Z.target / 2, alignItems: 'center', justifyContent: 'center' }, sheet: { flexGrow: 1, borderBottomLeftRadius: Z.turn, borderBottomRightRadius: Z.turn, paddingBottom: S.xl }, lookGrow: { flexGrow: 1, maxHeight: 460 }, lookBar: { height: Z.bar, borderRadius: Z.bar / 2 }, lookFill: { width: '60%', height: Z.bar, borderRadius: Z.bar / 2 }, lookFoot: { flexDirection: 'row', alignItems: 'center', gap: S.s }, dot: { width: 28, height: 28, borderRadius: 14, borderWidth: Z.stroke, alignItems: 'center', justifyContent: 'center' },
  consent: { paddingHorizontal: Z.gutter, paddingTop: S.l, paddingBottom: S.xl, gap: S.s, flexGrow: 1, borderBottomLeftRadius: Z.turn, borderBottomRightRadius: Z.turn }, agree: { flexDirection: 'row', gap: S.m, alignItems: 'flex-start', minHeight: Z.target }, box: { width: 28, height: 28, borderRadius: S.s, borderWidth: Z.stroke, alignItems: 'center', justifyContent: 'center' }, tick: { lineHeight: 24 },
});
