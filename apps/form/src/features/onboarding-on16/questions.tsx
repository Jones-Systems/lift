// The question screens. Each answer is met where it was given: the reply opens under it, and what it changed in the plan
// is shown with Undo beside it.
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { useFlow } from './flow';
import type { FactId } from './facts';
import { fact } from './facts';
import {
  AIMS, AREAS, buildPlan, checkFirst, dateText, DAYS, EXPERIENCES, KITS, list, nextDays, NOT_KNOWN, PLACES, RULES, STAGES, toggle, toggleDay,
  type Answers, type Asked, type Minutes, type Reply as ReplyText,
} from './model';
import { gap, size } from './settings';
import { Button, Chip, Chips, Help, Opens, Ruler, SourceButton, Span, Stops, Tabs, Txt, Undo, useEnv } from './ui';
import { Track } from './track';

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
      <Title lead="Choose the one closest to you. It shapes every session.">What should get easier?</Title>
      <Stops testID="on16-aim" label="What should get easier" value={answers.aim} onChange={(aim) => update({ aim })}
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
          <Opens style={s.reply}><Txt>{o.reply.why}</Txt><Txt soft>{KNOWN[o.id].text}</Txt><SourceButton id={KNOWN[o.id].fact} /></Opens>
        ) }))} />
    </>
  );
}

export function Expect() {
  const [at, setAt] = useState(0), stage = STAGES[at];
  return (
    <>
      <Title lead="Slide along to see how the first year often goes.">What usually comes first</Title>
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
function Session({ note }: { note?: string }) {
  const { answers, before, undo } = useFlow(), { tone } = useEnv();
  const now = useMemo(() => buildPlan(answers), [answers]), old = useMemo(() => (before ? buildPlan(before).map((m) => m.name) : null), [before]);
  const changed = old ? now.filter((m) => !old.includes(m.name)).length + old.filter((n) => !now.some((m) => m.name === n)).length : 0;
  return (
    <View style={[s.session, { backgroundColor: tone.lift }]} accessibilityLiveRegion="polite" testID="on16-peek">
      <View style={s.sessionHead}><Txt role="heading" style={s.fill}>Your first session</Txt>{before ? <Undo onPress={undo} testID="on16-undo" /> : null}</View>
      <View style={s.names}>{now.map((m) => { const fresh = !!old && !old.includes(m.name); return (
        <View key={m.name} style={s.nameRow}><View style={[s.nameDot, { backgroundColor: fresh ? tone.mark : tone.line, transform: [{ scale: fresh ? 1.4 : 1 }] }]} /><Txt role={fresh ? 'smallStrong' : 'small'} style={s.fill}>{m.name}</Txt></View>
      ); })}</View>
      <Txt role="small" soft>{changed ? `${changed === 1 ? 'One movement' : `${changed} movements`} changed with your last answer.` : note ?? `${now.length} movements, about ${answers.minutes} minutes.`}</Txt>
    </View>
  );
}

export function PlaceScreen() {
  const { answers, update } = useFlow();
  return (
    <>
      <Title lead="Choose what is there. The session below follows along.">Where will you train?</Title>
      <Chips row single label="Place" testID="on16-place" options={PLACES} selected={answers.place ? [answers.place] : []} onToggle={(place) => update({ place }, true)} />
      <View style={s.group}>
        <Txt role="strong">What do you have there?</Txt>
        <Chips label="Equipment" testID="on16-kit" options={KITS} selected={answers.kit} onToggle={(k) => update({ kit: toggle(answers.kit, k) }, true)} />
      </View>
      <Session />
    </>
  );
}

const LENGTHS: readonly { id: Minutes; title: string }[] = [{ id: 15, title: '15 min' }, { id: 25, title: '25 min' }, { id: 40, title: '40 min' }];
export function Week() {
  const { answers, update, before, undo } = useFlow(), { tone } = useEnv(), first = nextDays(answers.days, new Date(), 1)[0], n = answers.days.length;
  const advice = n === 1 ? 'One day counts. In gym records of 14,690 adults, one short weekly session went with clear gains in the first year.' : n === 0 ? 'Choose at least one day.' : n > 4 ? 'That is a full week. Many people do well with two or three and a day between.' : 'Two or more days also matches the World Health Organization’s advice for adults.';
  return (
    <>
      <Title lead="Two days is a good place to begin. You can change this any week.">What fits your week?</Title>
      <View style={s.week}>{DAYS.map((d) => { const on = answers.days.includes(d.id); return <Chip key={d.id} grow title={d.short.slice(0, 1)} a11y={d.name} on={on} onPress={() => update({ days: toggleDay(answers.days, d.id) }, true)} testID={`on16-day-${d.id}`} />; })}</View>
      <Opens key={n === 1 ? 'one' : n > 4 ? 'many' : 'few'}><Txt role="small" soft>{advice}</Txt>{n ? <SourceButton id={n === 1 ? 'weekly' : 'twice'} /> : null}</Opens>
      <View style={s.group}>
        <Txt role="strong">How long can a session be?</Txt>
        <Chips row single label="Session length" testID="on16-minutes" options={LENGTHS.map((l) => ({ id: String(l.id), title: l.title }))} selected={[String(answers.minutes)]} onToggle={(m) => update({ minutes: Number(m) as Minutes }, true)} />
      </View>
      <View style={[s.session, { backgroundColor: tone.lift }]} accessibilityLiveRegion="polite">
        <View style={s.sessionHead}><Txt role="heading" style={s.fill}>{first ? `First workout: ${DAYS.find((d) => d.id === first.day)!.name}` : 'No day chosen yet'}</Txt>{before ? <Undo onPress={undo} testID="on16-undo" /> : null}</View>
        <Txt role="small" soft>{first ? `${dateText(first.date)}, ${buildPlan(answers).length} movements. If a week goes missing, the plan waits. Missing one day didn’t set people back in a study of new habits.` : 'Tap a day above.'}</Txt>
        <SourceButton id="habit" />
      </View>
    </>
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
        <Button kind="plain" label="What Form doesn’t know" testID="on16-unknown" onPress={() => openSheet({ title: 'What Form doesn’t know or do', testID: 'unknown-sheet', body: <View style={{ gap: gap.s16 }}>{NOT_KNOWN.map((line) => <View key={line} style={s.nameRow}><View style={[s.nameDot, { backgroundColor: tone.line, marginTop: 10 }]} /><Txt style={s.fill}>{line}</Txt></View>)}</View> })} />
      </View>
    </>
  );
}
/** One thread runs through the three steps and is drawn again for each rule. */
function Step({ n, id, label, last, children }: { n: number; id: string; label: string; last?: boolean; children: ReactNode }) {
  const { tone } = useEnv();
  return (
    <View style={s.step}>
      <View style={s.thread}><View style={[s.threadDot, last ? { backgroundColor: tone.mark, width: 16, height: 16, borderRadius: 8 } : { backgroundColor: tone.line }]} />{last ? null : <View style={[s.threadLine, { backgroundColor: tone.line }]} />}</View>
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
      {RED_FLAGS.map((line) => <View key={line} style={s.nameRow}><View style={[s.nameDot, { backgroundColor: tone.mark, marginTop: 10 }]} /><Txt style={s.fill}>{line}</Txt></View>)}
      <Txt role="small" soft>Form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
    </View>
  );
}

export function Care() {
  const { answers, update, before, undo } = useFlow(), { tone, openSheet } = useEnv(), chosen = AREAS.filter((a) => answers.areas.includes(a.id)), first = checkFirst(answers);
  return (
    <>
      <Title lead="Optional. Your answers change the movements and stay on this phone."
        help={<Help title="Why Form asks" testID="on16-help-care">{['Sore or stiff areas change which version of a movement you get. A health condition decides whether Form suggests talking with a clinician first.', 'You can skip both. Form then starts with the gentler versions and keeps its safety notes where you need them.']}</Help>}>Anything to be careful about?</Title>
      <Chips label="Areas to be careful with" testID="on16-area" options={[...AREAS.map(({ id, title }) => ({ id: id as string, title })), { id: 'none', title: 'Nothing right now' }]} selected={answers.areasNone ? ['none'] : answers.areas}
        onToggle={(id) => update(id === 'none' ? { areasNone: !answers.areasNone, areas: [], worse: null } : { areasNone: false, areas: toggle(answers.areas, id as Answers['areas'][number]) }, true)} />
      {chosen.length ? (
        <Opens style={[s.session, { backgroundColor: tone.lift }]}>
          <View style={s.sessionHead}><Txt role="heading" style={s.fill}>What changes</Txt>{before ? <Undo onPress={undo} testID="on16-undo" /> : null}</View>
          {chosen.map((a) => <Txt key={a.id} role="small">{a.change}</Txt>)}
          <Txt role="strong" style={{ marginTop: gap.s8 }}>{`Is anything with your ${list(chosen.map((a) => a.noun))} new, severe or getting worse?`}</Txt>
          <Chips single label="New, severe or getting worse" testID="on16-worse" options={ASKED} selected={answers.worse ? [answers.worse] : []} onToggle={(worse) => update({ worse: answers.worse === worse ? null : worse })} />
        </Opens>
      ) : null}
      <View style={s.group}>
        <Txt role="strong">Do you have a heart, metabolic or kidney condition, or advice to limit activity?</Txt>
        <Chips single label="Health condition or advice to limit activity" testID="on16-condition" options={ASKED} selected={answers.condition ? [answers.condition] : []} onToggle={(condition) => update({ condition: answers.condition === condition ? null : condition })} />
      </View>
      {first ? (
        <Opens style={[s.session, { backgroundColor: tone.notice }]}>
          <Txt role="heading">Please talk with a clinician first</Txt>
          <Txt role="small">You can finish setting up. Form leaves out the timed check-ins and keeps everything at its gentlest until you’ve had that conversation.</Txt>
          <SourceButton id="screening" label="Why Form says this" />
        </Opens>
      ) : answers.condition === 'no' ? (
        <Opens><Txt role="small" soft>Thank you. Guidance for people without symptoms or known conditions is to start gently, and that is what your plan does.</Txt><SourceButton id="screening" /></Opens>
      ) : null}
      <Button kind="plain" label="When to stop and get help" icon="triangle-alert" style={s.left} testID="on16-urgent" onPress={() => openSheet({ title: 'When to stop and get help', body: <UrgentBody />, testID: 'urgent-sheet' })} />
    </>
  );
}

export function Weight() {
  const { answers, update } = useFlow(), { tone } = useEnv(), kg = answers.unit === 'kg', value = answers.weight ?? (kg ? 75 : 165), rises = buildPlan(answers)[0], reps = rises.sets.reduce((n, x) => n + x.amount, 0);
  return (
    <>
      <Title lead="It has one use: rising from a chair then counts toward the total you lift.">Your weight, if you’d like</Title>
      <Chips row single label="Unit" testID="on16-unit" options={[{ id: 'lb', title: 'Pounds' }, { id: 'kg', title: 'Kilograms' }]} selected={[answers.unit]} onToggle={(unit) => { if (unit !== answers.unit) update({ unit, weight: answers.weight === null ? null : Math.round(unit === 'kg' ? answers.weight * 0.4536 : answers.weight / 0.4536) }); }} />
      <Ruler testID="on16-weight" label="Your weight" value={value} min={kg ? 35 : 80} max={kg ? 200 : 440} labelEvery={10} spacing={12} unit={kg ? 'kilograms' : 'pounds'} onChange={(weight) => update({ weight })} />
      <View style={[s.session, { backgroundColor: tone.lift }]} accessibilityLiveRegion="polite">
        <Txt role="heading">{answers.weight === null ? 'Left blank for now' : `${(reps * value).toLocaleString('en-US')} ${answers.unit}`}</Txt>
        <Txt role="small" soft>{answers.weight === null ? `Your ${reps} rises are counted as repetitions.` : `is what ${reps} rises add to your first workout’s total.`}</Txt>
        {answers.weight !== null ? <Undo label="Leave it blank" onPress={() => update({ weight: null })} testID="on16-weight-clear" /> : null}
      </View>
      <View style={s.nameRow}><Icon name="lock-keyhole" size={20} color={tone.soft} /><Txt role="small" soft style={s.fill}>Form doesn’t ask your age, sex or height, because this plan doesn’t use them.</Txt></View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, title: { gap: gap.s8 }, titleRow: { flexDirection: 'row', alignItems: 'center', gap: gap.s12 }, reply: { gap: gap.s8 }, group: { gap: gap.s12 }, left: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  stage: { gap: gap.s12 }, life: { gap: gap.s4 }, session: { borderRadius: size.round, padding: gap.s20, gap: gap.s8 }, sessionHead: { flexDirection: 'row', alignItems: 'center', gap: gap.s8, minHeight: 32 },
  names: { gap: gap.s8 }, nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: gap.s12 }, nameDot: { width: 7, height: 7, borderRadius: 4, marginTop: 8 },
  week: { flexDirection: 'row', gap: 5, marginHorizontal: -4 }, pair: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginRight: -gap.s12 },
  chain: { marginTop: gap.s4 }, step: { flexDirection: 'row', gap: gap.s16 }, thread: { width: 16, alignItems: 'center', paddingTop: 7 }, threadDot: { width: 9, height: 9, borderRadius: 5 }, threadLine: { width: 2, flex: 1, borderRadius: 1, marginTop: 6, marginBottom: -2 }, stepBody: { flex: 1, gap: gap.s4, paddingBottom: gap.s24 }, stepLast: { paddingBottom: 0 },
});
