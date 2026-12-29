// The questions, and what the body and the plan answer back. Each one replies where it was asked.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { InfoId } from './info';
import {
  AGES, AREAS, areasPhrase, DAY_NAMES, EXPERIENCES, goalOf, GOALS, LENGTHS, LESSONS, MAX_GOALS, minutesOf, MOMENTS, PERIODS, PLACES, planChange, swapsWithout, TOOLS, toggled, UNKNOWN, versionOf, weekReply, workoutOf, workoutOn,
  type Answers, type AreaId, type Day, type ScreenId, type SlotId, type Tool,
} from './model';
import type { FlowView } from './scene';
import { sourceOf, type SourceId } from './sources';
import type { StageLook } from './figure/stageProps';
import { face, layout, pace, size, space, type } from './tokens';
import { Act, Button, Chip, Choices, Help, Option, Reply, s, Settle, T, useLook } from './ui';

export type StepProps = Readonly<{
  answers: Answers; answer: (patch: Partial<Answers>, said?: string | null) => void; view: FlowView; setView: (patch: Partial<FlowView>) => void; undo: { text: string; run: () => void } | null;
  openSource: (id: SourceId, applied?: string) => void; openInfo: (id: InfoId) => void; setLook: (look: StageLook) => void; go: (screen: ScreenId, way?: 1 | -1) => void;
  /** Brings a place in the words to the top of them. */ reveal: (y: number) => void;
}>;

export function Head({ title, help, onHelp, lead, side }: { title: string; help?: string; onHelp?: () => void; lead?: string; side?: boolean }) {
  return (
    <View style={[q.head, side && q.headSide]}>
      <View style={q.headRow}><T role="title" accessibilityRole="header" style={s.fill}>{title}</T>{help && onHelp ? <Help label={help} onPress={onHelp} testID="on18-help" /> : null}</View>
      {lead ? <T role="body" tone="soft">{lead}</T> : null}
    </View>
  );
}

export const WelcomeStep = {
  Words: () => { const { large } = useLook(), short = useWindowDimensions().height < layout.short; return (
    <View style={q.welcome}>
      <T role={short ? 'title' : 'hero'} accessibilityRole="header">See what strength does for your body</T>
      <T role="body" tone="soft">{large ? 'A first plan, built from published research.' : 'A few questions, and a first plan built from published research. The figure shows what each answer means for you.'}</T>
    </View>
  ); },
};

export function LookStep({ setLook }: StepProps) {
  const { id } = useLook();
  return (
    <>
      <Head title="How should it look?" lead="Everything changes with it, on this screen and all the others." />
      <View style={q.pair} accessibilityRole="radiogroup">
        <Chip label="Standard" detail="Quiet and dark" on={id === 'gallery'} onPress={() => setLook('gallery')} testID="on18-look-gallery" style={s.fill} />
        <Chip label="Easier to see" detail="Larger and lighter" on={id === 'clear'} onPress={() => setLook('clear')} testID="on18-look-clear" style={s.fill} />
      </View>
      <Reply text={id === 'clear' ? 'Larger words, stronger contrast and wider buttons. Aa at the top switches it back.' : 'If words are hard to read here, try the other one. Aa at the top switches at any time.'} />
    </>
  );
}

export function GoalStep({ answers, answer, setView }: StepProps) {
  const full = answers.goals.length >= MAX_GOALS;
  return (
    <View>
      {GOALS.map((g) => {
        const on = answers.goals.includes(g.id);
        return <Option key={g.id} label={g.label} many on={on} testID={`on18-goal-${g.id}`} onPress={() => { if (!on && full) { setView({ goal: null }); return; } const goals = toggled(answers.goals, g.id); answer({ goals }); setView({ goal: on ? goals[goals.length - 1] ?? null : g.id }); }} />;
      })}
    </View>
  );
}
GoalStep.Head = ({ openInfo }: StepProps) => <Head side title="What would you like from this?" help="Why we ask what you want" onHelp={() => openInfo('goal')} />;
GoalStep.Reply = ({ answers, view, openSource }: StepProps) => {
  const g = view.goal ? goalOf(view.goal) : null;
  if (!g && answers.goals.length >= MAX_GOALS) return <Reply text="Three is the most a first plan can lean toward. Tap one to take it off." />;
  return g && answers.goals.includes(g.id) ? <Reply text={g.reply} source={g.source} onSource={(id) => openSource(id)} /> : <T role="body" tone="soft">Choose up to three. The muscles each one uses light up on the figure.</T>;
};

export function DailyStep({ answers, view, setView, openInfo }: StepProps) {
  // Opens on a moment that belongs to what the person just chose.
  useEffect(() => { const own = MOMENTS.find((m) => m.goal && answers.goals.includes(m.goal)); if (own) setView({ moment: own.id, side: 'life' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const m = MOMENTS.find((x) => x.id === view.moment) ?? MOMENTS[0], side = m[view.side];
  return (
    <>
      <Head title="Same muscles, two places" help="How the figure decides what to light" onHelp={() => openInfo('figure')} />
      <Choices>{MOMENTS.map((x) => <Chip key={x.id} label={x.label} on={x.id === m.id} onPress={() => setView({ moment: x.id })} testID={`on18-moment-${x.id}`} style={q.slim} />)}</Choices>
      <Switch left="In your day" right="In your plan" on={view.side === 'plan'} onChange={(plan) => setView({ side: plan ? 'plan' : 'life' })} testID="on18-side" />
      <Settle on={m.id + view.side} style={q.text}><T role="heading">{side.title}</T><T role="body">{side.text}</T></Settle>
    </>
  );
}

/** Two sides of one thing. The light slides under the words. */
export function Switch({ left, right, on, onChange, testID }: { left: string; right: string; on: boolean; onChange: (right: boolean) => void; testID?: string }) {
  const { p, calm } = useLook(), [w, setW] = useState(0), at = useSharedValue(on ? 1 : 0);
  useEffect(() => { at.value = withTiming(on ? 1 : 0, { duration: calm ? 0 : pace.light }); }, [at, calm, on]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * w }] }));
  return (
    <View style={[q.switch, { backgroundColor: p.quiet, borderColor: p.edge }]} accessibilityRole="radiogroup">
      <Reanimated.View style={[q.thumb, { backgroundColor: p.quietOn, borderColor: p.lit }, slide]} pointerEvents="none" />
      {[left, right].map((label, i) => <View key={label} style={s.fill} onLayout={i ? undefined : (e) => setW(e.nativeEvent.layout.width)}><Button kind="plain" label={label} onPress={() => onChange(!!i)} testID={testID ? `${testID}-${i ? 'right' : 'left'}` : undefined} style={q.switchHalf} /></View>)}
    </View>
  );
}

export function ExperienceStep({ answers, answer }: StepProps) {
  return <View accessibilityRole="radiogroup" style={q.loose}>{EXPERIENCES.map((e) => <Option key={e.id} label={e.label} detail={e.detail} on={answers.experience === e.id} testID={`on18-experience-${e.id}`} onPress={() => answer({ experience: e.id })} />)}</View>;
}
ExperienceStep.Head = ({ openInfo }: StepProps) => <Head side title="How much strength training lately?" help="Why we ask about experience" onHelp={() => openInfo('experience')} />;
ExperienceStep.Reply = ({ answers, openSource }: StepProps) => {
  const e = EXPERIENCES.find((x) => x.id === answers.experience);
  return e ? <Reply text={e.reply} source={e.source} onSource={(id) => openSource(id)} /> : <T role="body" tone="soft">The figure lights as strongly as your plan will start.</T>;
};

export function AboutStep({ answers, answer, openInfo, openSource }: StepProps) {
  const age = AGES.find((x) => x.id === answers.age);
  return (
    <>
      <Head title="Your age, if you like" help="Why we ask, and what we leave out" onHelp={() => openInfo('about')} lead="It picks the studies we show you. It never limits the plan." />
      <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="Your age">{AGES.map((x) => <Chip key={x.id} label={x.label} on={x.id === answers.age} onPress={() => answer({ age: x.id === answers.age ? null : x.id })} testID={`on18-age-${x.id}`} style={q.half} />)}</View>
      {age ? <Reply text={age.reply} source={age.source} onSource={(id) => openSource(id)} /> : null}
    </>
  );
}

export function AheadStep({ answers, view, setView, openSource }: StepProps) {
  const all = PERIODS(answers.age), i = Math.max(0, all.findIndex((x) => x.id === view.period)), x = all[i];
  return (
    <>
      <Head title="What to expect, honestly" />
      <Stops labels={all.map((a) => a.label)} at={i} onAt={(n) => setView({ period: all[n].id })} />
      <Settle on={x.id} style={q.text}><T role="heading">{x.title}</T><T role="body">{x.feel}</T><T role="body" tone="soft"><T role="strong" tone="lit">In studies. </T>{x.honest}</T></Settle>
      {x.id === 'months' ? <Spread /> : null}
      <View style={s.replyActs}>{x.source ? <Act label="See the study" onPress={() => openSource(x.source!)} testID="on18-ahead-source" /> : null}<T role="small" tone="soft" style={q.promise}>Not a promise from form.</T></View>
    </>
  );
}
/** Five moments on one line. The light runs along it to the one you tap. */
function Stops(props: { labels: readonly string[]; at: number; onAt: (i: number) => void }) {
  const { large } = useLook();
  // Larger text has no room for five names on one line, so the same choice becomes five buttons.
  if (large) return <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="Periods">{props.labels.map((label, i) => <Chip key={label} label={label} on={i === props.at} onPress={() => props.onAt(i)} testID={`on18-stop-${label.replace(/ /g, '-').toLowerCase()}`} style={q.slim} />)}</View>;
  return <StopLine {...props} />;
}
function StopLine({ labels, at, onAt }: { labels: readonly string[]; at: number; onAt: (i: number) => void }) {
  const { p, calm } = useLook(), run = useSharedValue(at / (labels.length - 1));
  useEffect(() => { run.value = withTiming(at / (labels.length - 1), { duration: calm ? 0 : pace.turn }); }, [at, calm, labels.length, run]);
  const light = useAnimatedStyle(() => ({ width: `${run.value * 100}%` }));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Periods">
      <View style={[q.stopLine, { left: `${50 / labels.length}%`, right: `${50 / labels.length}%`, backgroundColor: p.track }]}><Reanimated.View style={[q.stopLight, { backgroundColor: p.lit }, light]} /></View>
      <View style={q.stops}>{labels.map((label, i) => <Stop key={label} label={label} on={i === at} past={i < at} onPress={() => onAt(i)} />)}</View>
    </View>
  );
}
function Stop({ label, on, past, onPress }: { label: string; on: boolean; past: boolean; onPress: () => void }) {
  const { p } = useLook();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} testID={`on18-stop-${label.replace(/ /g, '-').toLowerCase()}`} style={q.stop}>
      <View style={[q.dot, { backgroundColor: on || past ? p.lit : p.wall, borderColor: on || past ? p.lit : p.edge }, on && { transform: [{ scale: 1.3 }] }]} />
      <T role={on ? 'smallStrong' : 'small'} tone={on ? 'ink' : 'soft'} maxFontSizeMultiplier={1.3} style={s.center}>{label}</T>
    </Pressable>
  );
}
/** How far apart people ended after the same twelve weeks. It opens out from the left, as the results did. */
function Spread() {
  const { p, calm } = useLook(), at = useSharedValue(calm ? 1 : 0);
  useEffect(() => { at.value = withTiming(1, { duration: calm ? 0 : pace.turn * 2 }); }, [at, calm]);
  const grow = useAnimatedStyle(() => ({ width: `${at.value * 100}%` }));
  return (
    <View accessible accessibilityLabel="In one 12-week study the gain in strength differed between people, from 0 to 250 percent">
      <View style={[q.spread, { backgroundColor: p.track }]}><Reanimated.View style={[q.spread, { backgroundColor: p.lit }, grow]} /></View>
      <View style={q.ends}><T role="smallStrong">0%</T><T role="small" tone="soft">same program, 585 people</T><T role="smallStrong">250%</T></View>
    </View>
  );
}

const SLOTS: readonly SlotId[] = ['squat', 'hinge', 'press', 'pull', 'lunge', 'raise', 'push', 'calf', 'core'];
export function PlaceStep({ answers, answer, setView, undo, openInfo }: StepProps) {
  const { large } = useLook();
  const change = (patch: Partial<Answers>) => {
    const after = { ...answers, ...patch }, said = planChange(answers, after), slot = SLOTS.find((x) => versionOf(x, answers).move?.id !== versionOf(x, after).move?.id && versionOf(x, after).move);
    const added = (patch.tools?.length ?? 0) > answers.tools.length;
    if (slot) setView({ slot }); answer(patch, !answers.place ? null : said ?? (added && patch.tools ? 'Noted. Nothing has to change yet: the versions you have suit a first plan better. You can swap it in later.' : null));
  };
  const move = versionOf('squat', answers).move;
  return (
    <>
      <Head title="Where will you train?" help="How equipment changes the plan" onHelp={() => openInfo('place')} />
      <View style={large ? s.wrap : q.pair} accessibilityRole="radiogroup">{PLACES.map((x) => <Chip key={x.id} label={x.label} on={x.id === answers.place} onPress={() => change({ place: x.id, tools: x.tools })} testID={`on18-place-${x.id}`} style={[!large && s.fill, q.slim]} />)}</View>
      <T role="strong">What can you use?</T>
      <View style={s.wrap}>
        <Chip label="Only my body" on={!answers.tools.length && answers.place !== null} onPress={() => change({ tools: [], place: answers.place ?? 'home' })} testID="on18-tool-none" />
        {TOOLS.map((x) => <Chip key={x.id} many label={x.label} on={answers.tools.includes(x.id)} onPress={() => change({ tools: toggled<Tool>(answers.tools, x.id), place: answers.place ?? 'home' })} testID={`on18-tool-${x.id}`} />)}
      </View>
      {undo ? <Reply lead={undo.text.startsWith('Noted') ? undefined : 'Changed.'} text={undo.text} onUndo={undo.run} /> : <T role="body" tone="soft">{answers.place ? `${move?.name ?? 'Sit to stand'} is one of your movements. Tap what you have and watch it change.` : 'Nothing is needed to begin. A chair and a counter are enough.'}</T>}
    </>
  );
}

export function WeekStep({ answers, answer, view, setView, openSource, openInfo }: StepProps) {
  const { p } = useLook(), id = view.day === null ? null : workoutOn(view.day, answers);
  const tap = (day: Day) => { const on = answers.days.includes(day); answer({ days: [...toggled(answers.days, day)].sort((x, y) => x - y) }); setView({ day: on ? null : day }); };
  return (
    <>
      <Head title="Which days suit you?" help="How the week shares the work out" onHelp={() => openInfo('week')} />
      <View style={q.days}>
        {DAY_NAMES.map((name, i) => {
          const day = i as Day, on = answers.days.includes(day), w = workoutOn(day, answers);
          return (
            <Pressable key={name} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={on ? `${name}, workout ${w}` : name} onPress={() => tap(day)} testID={`on18-day-${i}`} style={q.day}>
              <View style={[q.dayDisc, { backgroundColor: on ? p.lit : p.quiet, borderColor: view.day === day ? p.ink : on ? p.lit : p.edge }]}><T role="strong" tone={on ? 'onLit' : 'ink'} maxFontSizeMultiplier={1.2}>{name.slice(0, name[0] === 'T' || name[0] === 'S' ? 2 : 1)}</T></View>
              <T role="small" tone="soft" maxFontSizeMultiplier={1.2}>{w ?? ' '}</T>
            </Pressable>
          );
        })}
      </View>
      <View style={q.pair} accessibilityRole="radiogroup" accessibilityLabel="Length of a workout">{LENGTHS.map((x) => <Chip key={x.id} label={x.label} on={x.id === answers.minutes} onPress={() => answer({ minutes: x.id })} testID={`on18-minutes-${x.id}`} style={[s.fill, q.slim]} spoken={`${x.label}, ${x.detail}`} />)}</View>
      <Reply lead={id && view.day !== null ? `${DAY_NAMES[view.day]}: ${workoutOf(id, answers).name.toLowerCase()}.` : undefined} text={weekReply(answers)} source="twoDays" onSource={(x) => openSource(x)} />
    </>
  );
}

export function CarefulStep({ answers, answer, view, setView }: StepProps) {
  const mark = (area: AreaId) => {
    const on = answers.areas.includes(area), patch = { areas: toggled(answers.areas, area), areasNone: false, worsening: null, swaps: on ? answers.swaps : swapsWithout(answers.swaps, area) } as const;
    setView({ area: on ? null : area }); answer(patch, planChange(answers, { ...answers, ...patch }) ?? (on ? null : area === 'other' ? 'Marked. form cannot tell what it needs, so every movement starts with its lightest version. Skip or swap whatever bothers it.' : `Your ${AREAS.find((x) => x.id === area)!.noun} is marked. The first week was already easy on it.`));
  };
  // A tap on the figure marks the nearest joint, just as the list does.
  useEffect(() => { if (view.touchedArea) { mark(view.touchedArea); setView({ touchedArea: null }); } }, [view.touchedArea]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View>
      <Option label="Nothing now" on={answers.areasNone} onPress={() => { answer({ areas: [], areasNone: !answers.areasNone, worsening: null }); setView({ area: null }); }} testID="on18-area-none" style={q.tight} />
      {AREAS.map((x) => <Option key={x.id} label={x.label} many on={answers.areas.includes(x.id)} onPress={() => mark(x.id)} testID={`on18-area-${x.id}`} style={q.tight} />)}
    </View>
  );
}
CarefulStep.Head = ({ openInfo }: StepProps) => <Head side title="Anything to go easy on?" help="Why we ask, and who sees it" onHelp={() => openInfo('careful')} />;
CarefulStep.Reply = ({ answers, undo, openSource }: StepProps) => (undo ? <Reply text={undo.text} onUndo={undo.run} />
  : answers.areasNone ? <Reply text="Good. If that changes, mark it later and the plan follows. Anyone with a known heart, metabolic or kidney condition should check with a clinician first." source="check" onSource={(id) => openSource(id)} />
    : answers.areas.length ? <T role="body">{`The plan is set to go easy on your ${areasPhrase(answers.areas)}.`}</T> : <T role="body" tone="soft">Tap the list, or the figure itself. This is optional, and only used to choose gentler movements.</T>);

export function CheckStep({ answers, answer, openInfo }: StepProps) {
  const phrase = areasPhrase(answers.areas.filter((x) => x !== 'balance')), known = areasPhrase(answers.areas.filter((x) => x !== 'balance' && x !== 'other')), stop = answers.worsening === 'yes' || answers.worsening === 'unsure';
  return (
    <>
      <Head title="Is any of it new, severe or getting worse?" lead={`About your ${phrase}. If it is, we suggest getting it checked first.`} />
      <View accessibilityRole="radiogroup">
        <Option label="No, it has been like this a while" on={answers.worsening === 'no'} onPress={() => answer({ worsening: 'no' })} testID="on18-check-no" />
        <Option label="Yes" on={answers.worsening === 'yes'} onPress={() => answer({ worsening: 'yes' })} testID="on18-check-yes" />
        <Option label="Not sure" on={answers.worsening === 'unsure'} onPress={() => answer({ worsening: 'unsure' })} testID="on18-check-unsure" />
      </View>
      {stop ? <Reply text={answers.areas.includes('other') ? `Have it checked by a clinician before you begin. form cannot tell which movements load something it does not know.${known ? ` Those that load your ${known} wait until then.` : ''}` : `Have it checked by a clinician before you train it. Until then your plan skips the movements that load your ${phrase}.`} />
        : answers.worsening === 'no' ? <Reply text="Then we use the gentler versions, and you decide when to move on from them." /> : null}
      <Act label="When to get urgent care" onPress={() => openInfo('urgent')} testID="on18-urgent" />
    </>
  );
}

export function ResearchStep({ answers, view, setView, openSource }: StepProps) {
  const l = LESSONS.find((x) => x.id === view.lesson), src = l ? sourceOf(l.source) : null;
  return (
    <>
      <Head title="How a study becomes your plan" />
      <Choices>
        {LESSONS.map((x) => <Chip key={x.id} label={x.label} on={x.id === view.lesson} onPress={() => setView({ lesson: x.id })} testID={`on18-lesson-${x.id}`} style={q.slim} />)}
        <Chip label="Not known" on={!l} onPress={() => setView({ lesson: 'unknown' })} testID="on18-lesson-unknown" style={q.slim} />
      </Choices>
      <Settle on={view.lesson} style={q.text}>
        {l && src ? <><T role="small" tone="soft">{src.kind}</T><T role="body">{src.found}</T><T role="heading">{l.plan(answers)}</T><Act label="Limits and source" onPress={() => openSource(l.source, l.plan(answers))} testID="on18-lesson-source" /></>
          : UNKNOWN.map((x) => <T key={x} role="body">{x}</T>)}
      </Settle>
    </>
  );
}

export function KeepStep({ answers, view, setView, openInfo }: StepProps) {
  const { p, scale } = useLook(), [agree, setAgree] = useState(false), [health, setHealth] = useState(false), [email, setEmail] = useState(''), [asked, setAsked] = useState(false), good = /^\S+@\S+\.\S+$/.test(email.trim());
  if (view.saved) return (
    <>
      <Head title="Your plan is kept" lead="This is a preview, so nothing was really sent." />
      <View style={q.kept}>{([['Your days', `${answers.days.map((d) => DAY_NAMES[d]).join(', ')}, about ${minutesOf(workoutOf('A', answers).parts, answers)} minutes`], ['Your movements', [...new Set([...workoutOf('A', answers).parts, ...workoutOf('B', answers).parts].map((x) => x.move.name))].join(', ')],
        ...(answers.areas.length ? [['What you go easy on', health ? areasPhrase(answers.areas) : 'Not kept, as you chose. Your movements stay as they are.']] : [])] as const).map(([a, b]) => <View key={a}><T role="strong">{a}</T><T role="body" tone="soft">{b}</T></View>)}</View>
      <Act label="Undo" onPress={() => setView({ saved: false })} testID="on18-undo" />
    </>
  );
  return (
    <>
      <Head title="Keep your plan" help="What is saved, and what is not" onHelp={() => openInfo('privacy')} />
      <TextInput value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor={p.soft} accessibilityLabel="Email address" autoCapitalize="none" autoComplete="email" keyboardType="email-address" inputMode="email" testID="on18-email"
        style={[q.input, { color: p.ink, borderColor: asked && !good ? p.lit : p.edge, backgroundColor: p.quiet, fontFamily: face.body, fontSize: type.body.size * scale }]} />
      <View>
        <Option many label="Save my answers and plan" detail="Needed to keep them" on={agree} onPress={() => setAgree(!agree)} testID="on18-consent-plan" />
        {answers.areas.length ? <Option many label="Save what I go easy on" detail="Optional. Used only to choose movements" on={health} onPress={() => setHealth(!health)} testID="on18-consent-health" /> : null}
      </View>
      {asked && (!good || !agree) ? <View accessibilityLiveRegion="polite"><T role="smallStrong" tone="lit">{!email.trim() ? 'Enter your email address.' : !good ? 'Check the email address.' : 'Tick “Save my answers and plan” to keep it.'}</T></View> : null}
      <Button kind={good ? 'main' : 'quiet'} label="Save my plan" onPress={() => { setAsked(true); if (good && agree) setView({ saved: true }); }} testID="on18-save" />
      <View><T role="small" tone="soft">By saving you agree to the Terms and Privacy Policy.</T><Act label="Read them first" onPress={() => openInfo('terms')} testID="on18-terms" /></View>
    </>
  );
}

const q = StyleSheet.create({
  head: { gap: space.xs }, headSide: { paddingHorizontal: space.xl, paddingBottom: space.s }, headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s }, welcome: { gap: space.m, paddingBottom: space.s },
  pair: { flexDirection: 'row', gap: space.s }, slim: { paddingHorizontal: space.m }, half: { flexGrow: 1, flexBasis: '40%' }, loose: { gap: space.xs }, text: { gap: space.xs }, tight: { minHeight: size.target, paddingVertical: space.xs },
  switch: { flexDirection: 'row', borderRadius: size.pill, borderWidth: size.line }, thumb: { position: 'absolute', top: space.none, bottom: space.none, left: space.none, width: size.half, borderRadius: size.pill, borderWidth: size.edge }, switchHalf: { minHeight: size.target, paddingHorizontal: space.s, paddingVertical: space.s },
  promise: { alignSelf: 'center' },
  stops: { flexDirection: 'row' }, stop: { flex: 1, minHeight: size.set, alignItems: 'center', gap: space.s, paddingTop: space.s }, stopLine: { position: 'absolute', top: space.s + size.stop / 2, height: size.edge }, stopLight: { height: size.edge }, dot: { width: size.stop, height: size.stop, borderRadius: size.stop, borderWidth: size.edge },
  spread: { height: size.chart, borderRadius: size.chart }, ends: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.xs },
  days: { flexDirection: 'row', justifyContent: 'space-between' }, day: { alignItems: 'center', minWidth: size.day, flex: 1 }, dayDisc: { width: size.day, height: size.day, borderRadius: size.day, borderWidth: size.edge, alignItems: 'center', justifyContent: 'center' },
  kept: { gap: space.m },
  input: { minHeight: size.action, borderRadius: size.radius, borderWidth: size.line, paddingHorizontal: space.l },
});
