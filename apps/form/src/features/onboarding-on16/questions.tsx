// The question screens. Each answer is met where it was given: the reply opens under it, and what it changed in the plan
// is shown with Undo beside it.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../shared/icons';
import { useFlow } from './flow';
import type { FactId } from './facts';
import { fact } from './facts';
import { minutesFor, flagged, AIMS, AREAS, buildPlan, DAYS, experienceReply, EXPERIENCES, kitsAt, usualKit, sameDay, nextDays, NOT_KNOWN, PLACES, RULES, STAGES, toggle, toggleDay, type Answers, type Asked, type Day, type Minutes, type Reply as ReplyText } from './model';
import { gap, needle, size } from './settings';
import { Button, Chips, Help, Opens, Ruler, SourceButton, Span, Stops, Tabs, Txt, Undo, useEnv } from './ui';
import { Track } from './track';
import { dim } from './tokens';

export function Title({ children, lead, help }: { children: string; lead?: string; help?: ReactNode }) {
  return (
    <View style={s.title}>
      <View style={s.titleRow}><Txt role="title" accessibilityRole="header" style={s.fill}>{children}</Txt>{help}</View>
      {lead ? <Txt soft>{lead}</Txt> : null}
    </View>
  );
}

function Reply({ reply, link }: { reply: ReplyText; link: string }) {
  const { tone } = useEnv();
  return (
    <Opens style={s.reply}>
      <Txt>{reply.why}</Txt>
      {reply.life ? <Txt style={{ color: tone.soft }}>{reply.life}</Txt> : null}
      {reply.fact ? <SourceButton id={reply.fact} label={link} /> : null}
    </Opens>
  );
}

export function Aim() {
  const { answers, update } = useFlow();
  return (
    <>
      <Title lead="Choose the one closest to you. It decides what your sessions lean toward.">What matters most to you now?</Title>
      <Stops testID="on16-aim" label="What matters most to you now" value={answers.aim} onChange={(aim) => update({ aim })}
        options={AIMS.map((o) => ({ id: o.id, title: o.title, below: <Reply reply={o.reply} link="The research behind this" /> }))} />
    </>
  );
}

const KNOWN: Record<string, { text: string; fact: FactId }> = {
  new: { text: 'You’re not behind. About one in four US adults meets both activity guidelines.', fact: 'notBehind' },
  some: { text: 'In one trial, people regained strength quickly after a 10-week break.', fact: 'pause' },
  regular: { text: 'In one small trial, stopping a repetition or two short built about as much thigh muscle.', fact: 'shortOfFailure' },
};
export function ExperienceScreen() {
  const { answers, update } = useFlow();
  return (
    <>
      <Title lead="This decides how many sets you do and how light you begin.">How much strength training have you done?</Title>
      <Stops testID="on16-experience" label="Strength training so far" value={answers.experience} onChange={(experience) => update({ experience })}
        options={EXPERIENCES.map((o) => ({ id: o.id, title: o.title, below: (
          <Opens style={s.reply}><Txt>{experienceReply(answers, o.id)}</Txt><Txt soft>{KNOWN[o.id].text}</Txt><SourceButton id={KNOWN[o.id].fact} /></Opens>
        ) }))} />
    </>
  );
}

export function Expect() {
  const [at, setAt] = useState(0), stage = STAGES[at];
  return (
    <>
      <Title lead="Slide along to see what comes first and what takes longer.">How a first year often goes</Title>
      <Track labels={STAGES.map((x) => x.when)} value={at} onChange={setAt} testID="on16-stage" label="Time since you started" />
      <Opens key={stage.id} style={s.stage}>
        <Txt role="heading">{stage.title}</Txt>
        <Txt>{stage.feel}</Txt>
        <View style={s.life}><Txt role="smallStrong">On an ordinary day</Txt><Txt soft>{stage.life}</Txt></View>
        {stage.span ? <View style={s.life}><Txt role="small" soft>{stage.span.title}</Txt><Span data={stage.span} /></View> : null}
        <SourceButton id={stage.fact} />
      </Opens>
      <Txt role="small" soft>People differ a lot. These come from studies, not from Form, and they are not a promise.</Txt>
    </>
  );
}

/** The first session as it stands, with whatever the last answer changed marked, and Undo beside it. */
function Session({ undoHere = true }: { undoHere?: boolean }) {
  const { answers, before, undo } = useFlow(), { tone } = useEnv();
  const now = useMemo(() => buildPlan(answers), [answers]), old = useMemo(() => (before ? buildPlan(before).map((m) => m.name) : null), [before]);
  const changed = old ? Math.max(now.filter((m) => !old.includes(m.name)).length, old.filter((n) => !now.some((m) => m.name === n)).length) : 0;
  return (
    <View style={[s.session, { backgroundColor: tone.lift }]} accessibilityLiveRegion="polite" testID="on16-peek">
      <View style={s.sessionHead}><Txt role="heading" style={s.fill}>Your first session</Txt>{before && undoHere ? <Undo onPress={undo} testID="on16-undo" /> : null}</View>
      <View style={s.names}>{now.map((m) => { const fresh = !!old && !old.includes(m.name); return (
        <View key={m.name} style={s.nameRow}><View style={[s.nameDot, { backgroundColor: fresh ? tone.mark : tone.line, transform: [{ scale: fresh ? 1.4 : 1 }] }]} /><Txt role={fresh ? 'smallStrong' : 'small'} style={s.fill}>{m.name}</Txt></View>
      ); })}</View>
      <Txt role="small" soft>{changed ? `${changed === 1 ? 'One movement' : `${changed} movements`} changed with your last answer.` : `${now.length} movements, about ${minutesFor(answers, now)} minutes.`}</Txt>
    </View>
  );
}

/** On a short phone the session is below the fold, so Undo comes up beside the group that was changed. */
function GroupHead({ children, undo }: { children: string; undo: (() => void) | null }) {
  return <View style={s.groupHead}><Txt role="strong" style={s.fill}>{children}</Txt>{undo ? <Undo onPress={undo} testID="on16-undo" /> : null}</View>;
}
export function PlaceScreen() {
  const { answers, update, before, undo } = useFlow(), { height } = useWindowDimensions(), short = height < 720;
  return (
    <>
      <Title lead="Choose what you’ll have. Your first session updates below.">Where will you train?</Title>
      <Chips row single label="Place" testID="on16-place" options={PLACES} selected={answers.place ? [answers.place] : []} onToggle={(place) => { if (place !== answers.place) update({ place, kit: usualKit(place) }, true); }} />
      <View style={s.group}>
        <GroupHead undo={short && before ? undo : null}>What do you have there?</GroupHead>
        <Chips label="Equipment" testID="on16-kit" options={kitsAt(answers.place)} selected={answers.kit} onToggle={(k) => update({ kit: toggle(answers.kit, k) }, true)} />
      </View>
      <Session undoHere={!short} />
    </>
  );
}

const LENGTHS: readonly { id: Minutes; title: string }[] = [{ id: 15, title: '15 min' }, { id: 25, title: '25 min' }, { id: 40, title: '40 min' }];
export function Week() {
  const { answers, update, before, undo } = useFlow(), today = new Date(), first = nextDays(answers.days, today, 1)[0], n = answers.days.length, count = buildPlan(answers).length;
  const advice = n === 1 ? 'One day counts. In gym records of 14,690 adults, one short weekly session went with clear gains in the first year.' : n === 0 ? 'Choose at least one day.' : n > 4 ? 'That is a full week. Leave a day between sessions when you can.' : 'The World Health Organization recommends strength work on at least two days a week for adults.';
  return (
    <>
      <Title lead="Two days is a good place to begin. You can change this any week.">What fits your week?</Title>
      <WeekLine days={answers.days} onDay={(d) => update({ days: toggleDay(answers.days, d) }, true)} />
      <Opens key={n === 0 ? 'none' : n === 1 ? 'one' : n > 4 ? 'many' : 'few'}><Txt role="small" soft>{advice}</Txt>{n && n < 5 ? <SourceButton id={n === 1 ? 'weekly' : 'twice'} /> : null}</Opens>
      <View style={s.group}>
        <Txt role="strong">How long can a session be?</Txt>
        <Chips row single label="Session length" testID="on16-minutes" options={LENGTHS.map((l) => ({ id: String(l.id), title: l.title }))} selected={[String(answers.minutes)]} onToggle={(m) => update({ minutes: Number(m) as Minutes }, true)} />
      </View>
      <View style={s.after} accessibilityLiveRegion="polite">
        <View style={s.sessionHead}><Txt role="heading" style={s.fill}>{first ? `${count} movements, ${sameDay(first.date, today) ? 'starting today if you like' : `starting ${DAYS.find((d) => d.id === first.day)!.name}`}` : 'No day chosen yet'}</Txt>{before ? <Undo onPress={undo} testID="on16-undo" /> : null}</View>
        <Txt role="small" soft>{first ? `${minutesFor(answers) < answers.minutes ? `With two sets of each it takes about ${minutesFor(answers)} minutes to begin with. ` : ''}Miss a week and the plan waits for you. In a study of new habits, missing one day didn’t set people back.` : 'Tap a day on the line above.'}</Txt>
        {first ? <SourceButton id="habit" /> : null}
      </View>
    </>
  );
}
/** The week as one line with seven places on it. A chosen day grows out of the line and settles. */
function WeekLine({ days, onDay }: { days: readonly Day[]; onDay: (d: Day) => void }) {
  const { tone } = useEnv();
  return (
    <View style={s.week} accessibilityLabel="Training days">
      <View style={[s.weekThread, { backgroundColor: tone.line }]} />
      {DAYS.map((d) => <DayStop key={d.id} name={d.name} short={d.short} on={days.includes(d.id)} onPress={() => onDay(d.id)} testID={`on16-day-${d.id}`} />)}
    </View>
  );
}
function DayStop({ name, short, on, onPress, testID }: { name: string; short: string; on: boolean; onPress: () => void; testID: string }) {
  const { tone, calm, big, narrow } = useEnv(), k = useSharedValue(on ? 1 : 0);
  useEffect(() => { k.value = calm ? (on ? 1 : 0) : withSpring(on ? 1 : 0, needle); }, [on, calm, k]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: 0.42 + k.value * 0.58 }] })), pip = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, k.value)) }));
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={name} onPress={onPress} style={s.dayStop}>
      <Reanimated.View style={[s.dayMark, { backgroundColor: on ? tone.mark : tone.room, borderColor: on ? tone.mark : tone.soft }, grow]}><Reanimated.View style={pip}><Icon name="check" size={18} color={tone.dark ? tone.room : '#ffffff'} /></Reanimated.View></Reanimated.View>
      <Txt role={on ? 'smallStrong' : 'small'} cap soft={!on} align="center">{big || narrow ? short.slice(0, 1) : short}</Txt>
    </Pressable>
  );
}

export function Rules() {
  const { answers } = useFlow(), { tone, openSheet } = useEnv(), [id, setId] = useState(RULES[0].id), rule = RULES.find((r) => r.id === id)!, f = fact(rule.fact);
  return (
    <>
      <Title lead="Form’s rules come from published research. Pick one and follow it into your plan.">From a study to your plan</Title>
      <Tabs label="Rule" testID="on16-rule" options={RULES} value={id} onChange={setId} />
      <View style={s.chain}>
        <Step n={0} id={id} label={f.kind}><Txt>{f.says}</Txt></Step>
        <Step n={1} id={id} label="What to keep in mind"><Txt soft>{f.limit}</Txt></Step>
        <Step n={2} id={id} label="So in your plan" last><Txt role="strong">{rule.choice(answers)}</Txt></Step>
      </View>
      <View style={s.pair}>
        <View style={{ paddingVertical: gap.s8 }}><SourceButton id={rule.fact} /></View>
        <Button kind="plain" label="What Form doesn’t know" testID="on16-unknown" onPress={() => openSheet({ title: 'What Form doesn’t know or do', testID: 'unknown-sheet', body: <View style={{ gap: gap.s16 }}>{NOT_KNOWN.map((line) => <View key={line} style={s.nameRow}><View style={[s.nameDot, { backgroundColor: tone.line, marginTop: dim.questions.inline.marginTop }]} /><Txt style={s.fill}>{line}</Txt></View>)}</View> })} />
      </View>
    </>
  );
}
/** One thread runs through the three steps and is drawn again for each rule. */
function Step({ n, id, label, last, children }: { n: number; id: string; label: string; last?: boolean; children: ReactNode }) {
  const { tone } = useEnv();
  return (
    <View style={s.step}>
      <View style={s.thread}><View style={[s.threadDot, last ? { backgroundColor: tone.mark, width: dim.questions.inline.width, height: dim.questions.inline.height, borderRadius: dim.questions.inline.borderRadius } : { backgroundColor: tone.line }]} />{last ? null : <View style={[s.threadLine, { backgroundColor: tone.line }]} />}</View>
      <Opens key={id} delay={n * 90} style={[s.stepBody, last && s.stepLast]}><Txt role="smallStrong" soft>{label}</Txt>{children}</Opens>
    </View>
  );
}

const ASKED: readonly { id: Asked; title: string }[] = [{ id: 'no', title: 'No' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' }];
export const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;
export function UrgentBody() {
  const { tone } = useEnv();
  return (
    <View style={{ gap: gap.s12 }}>
      <Txt role="strong">Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
      {RED_FLAGS.map((line) => <View key={line} style={s.nameRow}><View style={[s.nameDot, { backgroundColor: tone.mark, marginTop: dim.questions.inline.marginTop }]} /><Txt style={s.fill}>{line}</Txt></View>)}
      <Txt role="small" soft>Form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
    </View>
  );
}

/** The only thing that lifts the gentlest plan: the person saying that a clinician agrees. It can be taken back in the same place. */
export function ClinicianSaid() {
  const { answers, update } = useFlow();
  if (!answers.cleared) return <Button kind="soft" label="A clinician says I can go ahead" testID="on16-cleared" onPress={() => update({ cleared: true })} />;
  return <View style={s.sessionHead} accessibilityLiveRegion="polite"><Txt role="small" style={s.fill}>You said a clinician agrees. Your plan now follows your other answers, and any weight begins light.</Txt><Undo testID="on16-uncleared" onPress={() => update({ cleared: false })} /></View>;
}

export function Care() {
  const { answers, update, before, undo, bringUp } = useFlow(), asked = useRef<View | null>(null), { tone, openSheet } = useEnv(), chosen = AREAS.filter((a) => answers.areas.includes(a.id)), first = flagged(answers);
  const pick = (id: string) => {
    if (id === 'none') { update({ areasNone: !answers.areasNone, areas: [], worse: null }, answers.areas.length > 0); return; }
    const areas = toggle(answers.areas, id as Answers['areas'][number]); update({ areasNone: false, areas, worse: areas.length ? answers.worse : null }, true);
  };
  const notice = (
    <Opens style={[s.session, { backgroundColor: tone.notice }]}>
      {answers.cleared ? null : <><Txt role="heading">Please talk with a clinician first</Txt>
      <Txt role="small">You can finish setting up. Until a clinician says you can go ahead, your plan has no added weight, two sets of each movement and something to hold for balance.</Txt></>}
      <ClinicianSaid />
      <SourceButton id="screening" label="Why Form asks" />
    </Opens>
  );
  return (
    <>
      <Title lead="Optional. Your answers change the movements and stay on this phone."
        help={<Help title="Why Form asks" testID="on16-help-care">{['A health condition, or something getting worse, decides whether Form suggests talking with a clinician first. Sore or stiff areas change which version of a movement you get.', 'You can skip both. Your plan then follows your other answers, and every movement can be swapped for another version.']}</Help>}>Anything to be careful about?</Title>
      <View style={s.group}>
        <Txt role="strong">Do you have a heart, metabolic or kidney condition, or advice to limit activity?</Txt>
        <Chips row single label="Health condition or advice to limit activity" testID="on16-condition" options={ASKED} selected={answers.condition ? [answers.condition] : []} onToggle={(condition) => update({ condition: answers.condition === condition ? null : condition, cleared: false })} />
        {first && answers.condition !== 'no' && answers.condition ? notice : null}
      </View>
      <View style={s.group}>
        <GroupHead undo={before ? undo : null}>Does anything here need care?</GroupHead>
        <Chips label="Areas to be careful with" testID="on16-area" options={[...AREAS.map(({ id, title }) => ({ id: id as string, title })), { id: 'none', title: 'None of these' }]} selected={answers.areasNone ? ['none'] : answers.areas} onToggle={pick} />
        {chosen.length ? <Opens key={chosen.map((a) => a.id).join()} style={s.changes}>{chosen.map((a) => <View key={a.id} style={s.nameRow}><View style={[s.nameDot, { backgroundColor: tone.mark }]} /><Txt role="small" style={s.fill}>{a.change}</Txt></View>)}</Opens> : null}
      </View>
      {chosen.length ? (
        <View ref={asked} style={s.group}>
          <Txt role="strong">Is any of this new, severe or getting worse?</Txt>
          <Chips row single label="New, severe or getting worse" testID="on16-worse" options={ASKED} selected={answers.worse ? [answers.worse] : []} onToggle={(worse) => { update({ worse: answers.worse === worse ? null : worse, cleared: false }); if (worse !== 'no' && answers.worse !== worse) bringUp(asked.current); }} />
          {first && (answers.condition === 'no' || !answers.condition) ? notice : null}
        </View>
      ) : null}
      <Button kind="plain" label="When to stop and get help" icon="triangle-alert" style={s.left} testID="on16-urgent" onPress={() => openSheet({ title: 'When to stop and get help', body: <UrgentBody />, testID: 'urgent-sheet' })} />
    </>
  );
}

const PER_LB = 0.45359237;
export function Weight() {
  const { answers, update } = useFlow(), { tone } = useEnv(), kg = answers.unit === 'kg', shown = answers.weight === null ? null : Math.round(kg ? answers.weight * PER_LB : answers.weight);
  return (
    <>
      <Title lead="It has one use. With it, rising from a chair counts toward the total you lift. Without it, your rises are simply counted.">Your weight, if you’d like</Title>
      <Chips row single label="Unit" testID="on16-unit" options={[{ id: 'lb', title: 'Pounds' }, { id: 'kg', title: 'Kilograms' }]} selected={[answers.unit]} onToggle={(unit) => update({ unit })} />
      <Ruler typed blank={shown === null} testID="on16-weight" label="Your weight" value={shown ?? (kg ? 75 : 165)} min={kg ? 35 : 80} max={kg ? 200 : 440} labelEvery={10} spacing={12} unit={kg ? 'kilograms' : 'pounds'} onChange={(n) => update({ weight: kg ? n / PER_LB : n })} />
      <View style={s.blank}>{shown === null ? <Txt role="small" soft align="center">Slide the scale, or tap the line and type.</Txt> : <Undo label="Leave it blank" onPress={() => update({ weight: null })} testID="on16-weight-clear" />}</View>
      <View style={s.nameRow}><Icon name="lock-keyhole" size={20} color={tone.soft} /><Txt role="small" soft style={s.fill}>Form doesn’t ask your age, sex or height, because this plan doesn’t use them.</Txt></View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, title: { gap: gap.s8 }, titleRow: { flexDirection: 'row', alignItems: 'center', gap: gap.s12 }, reply: { gap: gap.s8 }, group: { gap: gap.s12 }, left: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  stage: { gap: gap.s12 }, life: { gap: gap.s4 }, session: { borderRadius: size.round, padding: gap.s20, gap: gap.s8 }, sessionHead: { flexDirection: 'row', alignItems: 'center', gap: gap.s8, minHeight: dim.questions.sessionHead.minHeight },
  names: { gap: gap.s8 }, nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: gap.s12 }, nameDot: { width: dim.questions.nameDot.width, height: dim.questions.nameDot.height, borderRadius: dim.questions.nameDot.borderRadius, marginTop: gap.s8 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: gap.s8, minHeight: dim.questions.groupHead.minHeight }, after: { gap: gap.s4 }, changes: { gap: gap.s4 }, blank: { alignItems: 'center', minHeight: size.target, justifyContent: 'center' },
  week: { flexDirection: 'row', marginHorizontal: -gap.s8 }, weekThread: { position: 'absolute', left: dim.questions.weekThread.left, right: dim.questions.weekThread.right, top: dim.questions.weekThread.top, height: dim.questions.weekThread.height, borderRadius: dim.questions.weekThread.borderRadius }, dayStop: { flex: 1, minHeight: dim.questions.dayStop.minHeight, alignItems: 'center', paddingTop: dim.questions.dayStop.paddingTop }, dayMark: { width: dim.questions.dayMark.width, height: dim.questions.dayMark.height, borderRadius: dim.questions.dayMark.borderRadius, borderWidth: dim.questions.dayMark.borderWidth, alignItems: 'center', justifyContent: 'center', marginBottom: dim.questions.dayMark.marginBottom }, pair: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginRight: -gap.s12 },
  chain: { marginTop: gap.s4 }, step: { flexDirection: 'row', gap: gap.s16 }, thread: { width: dim.questions.thread.width, alignItems: 'center', paddingTop: dim.questions.thread.paddingTop }, threadDot: { width: dim.questions.threadDot.width, height: dim.questions.threadDot.height, borderRadius: dim.questions.threadDot.borderRadius }, threadLine: { width: dim.questions.threadLine.width, flex: 1, borderRadius: dim.questions.threadLine.borderRadius, marginTop: dim.questions.threadLine.marginTop, marginBottom: dim.questions.threadLine.marginBottom }, stepBody: { flex: 1, gap: gap.s4, paddingBottom: gap.s24 }, stepLast: { paddingBottom: 0 },
});
