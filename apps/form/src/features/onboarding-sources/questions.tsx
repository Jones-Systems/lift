// The reader's side: every question, on paper. An answer turns to the research color and opens to its reason.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, useWindowDimensions, View } from 'react-native';
import { RangeBand } from './charts';
import type { SourceId } from './evidence';
import {
  AGES, CARE, DAY_NAMES, DAY_SHORT, GEAR, GOALS, holdFirst, leftOut, PLACES, planMoves, spokenDays, STARTS, STOP_SIGNS, toggle, weekMinutes, weekNote,
  type Answers, type Changing, type Day, type Edits, type Minutes, type Place,
} from './model';
import { FONT_SET, R, S, SIZE, TYPE } from './tokens';
import { Answer, Button, Chip, Heading, Icon, Label, Open, SourceLink, Tabs, Txt, UndoLine, useGrow, useLook } from './ui';
import { Text } from 'react-native';

export type StepProps = { a: Answers; set: (patch: Partial<Answers>) => void; edits: Edits; setEdits: (edits: Edits) => void; /** Opens everything they have told us. */ onAnswers?: () => void };

export function Reading({ a, set }: StepProps) {
  const { palette: c, large } = useLook(), short = useWindowDimensions().height < SIZE.short;
  const sample = (easy: boolean, k = (easy ? 1.25 : 1) * (large ? 1.5 : 1)) => (
    <View style={s.sample}>
      <Text style={{ fontFamily: FONT_SET.display, fontSize: TYPE.heading.size * k, lineHeight: TYPE.heading.line * k, color: c.ink }}>Two days a week</Text>
      {short ? null : <Text style={{ fontFamily: FONT_SET.text, fontSize: TYPE.meta.size * k, lineHeight: TYPE.meta.line * k, color: easy ? c.ink : c.soft }}>Legs, hips, chest and back, about thirty minutes each time.</Text>}
    </View>
  );
  return (
    <>
      <Heading title="First, make it easy to read" lead={short ? undefined : 'Choose one and this page changes with you.'} why="Some of this is worth reading closely, so comfort comes first. You can change it at any time from the Aa button at the top." />
      <View style={s.list} accessibilityRole="radiogroup">
        {([['standard', 'Standard', 'Regular text, quieter tones'], ['easy', 'Easier to see', 'Larger text, stronger contrast']] as const).map(([id, title, detail]) => {
          const on = a.look === id;
          return (
            <Pressable key={id} testID={`sources-look-${id}`} accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${title}. ${detail}`} onPress={() => set({ look: id })} style={[s.look, short && s.lookShort, { backgroundColor: on ? c.pick : c.raised }]}>
              <View style={s.lookHead}><View style={s.fill}><Label color={on ? c.onPick : c.ink}>{title}</Label><Label role="meta" color={on ? c.onPickSoft : c.soft}>{detail}</Label></View>{on ? <Icon name="check" size="standard" color={c.onPick} /> : null}</View>
              <View style={[s.specimen, short && s.specimenShort, { backgroundColor: c.page }]}>{sample(id === 'easy')}</View>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

/** Answers sit further apart where there is room for it, and close up on a small phone. */
function useList() { const { height } = useWindowDimensions(); return height < SIZE.short ? s.listShort : height >= SIZE.peekFrom ? s.listTall : s.list; }

export function GoalStep({ a, set }: StepProps) {
  const list = useList();
  return (
    <>
      <Heading title="What would you like strength for?" why="It shapes your plan, and the reasons and studies we show you. You can change it later." />
      <View style={list} accessibilityRole="radiogroup">{GOALS.map((g) => <Answer key={g.id} {...g} on={a.goal === g.id} onPress={() => set({ goal: g.id })} testID={`sources-goal-${g.id}`} />)}</View>
    </>
  );
}

export function StartStep({ a, set }: StepProps) {
  const list = useList();
  return (
    <>
      <Heading title="How much strength training do you do now?" why="It sets how many sets you begin with. Any strength work counts, including classes and exercises at home." />
      <View style={list} accessibilityRole="radiogroup">{STARTS.map((g) => <Answer key={g.id} {...g} on={a.start === g.id} onPress={() => set({ start: g.id })} testID={`sources-start-${g.id}`} />)}</View>
    </>
  );
}

/** A chosen day fills as far as its workout is long. */
const FILL: Record<Minutes, number> = { 20: 0.6, 30: 0.76, 45: 1 };
function DayBar({ day, on, minutes, onPress }: { day: Day; on: boolean; minutes: Minutes; onPress: () => void }) {
  const { palette: c } = useLook(), t = useGrow(`${on}${minutes}`, 420);
  return (
    <Pressable testID={`sources-day-${day}`} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={`${DAY_NAMES[day]}: ${on ? 'strength' : 'rest or an easy walk'}`} onPress={onPress} style={s.day}>
      <View style={[s.dayBar, { backgroundColor: c.raised }]}>{on ? <View style={[s.dayFill, { backgroundColor: c.pick, height: SIZE.dayTall * FILL[minutes] * t }]} /> : null}<View style={s.dayName}>{on ? <Icon name="check" size="inline" color={c.onPick} /> : null}<Label role="small" color={on ? c.onPick : c.soft} lines={1}>{DAY_SHORT[day]}</Label></View></View>
    </Pressable>
  );
}

export function WeekStep({ a, set }: StepProps) {
  const { palette: c, large } = useLook(), note = weekNote(a), total = weekMinutes(a), [before, setBefore] = useState<Pick<Answers, 'days' | 'snacks'> | null>(null);
  return (
    <>
      <Heading title="Which days could work?" why="Days between workouts give your muscles time to recover. Choose what fits your life; you can move a workout at any time." />
      {large ? <View style={s.chips}>{DAY_NAMES.map((name, i) => <Chip key={name} title={name} on={a.days.includes(i as Day)} onPress={() => set({ days: toggle(a.days, i as Day) })} testID={`sources-day-${i}`} />)}</View>
        : <View style={s.days}>{DAY_NAMES.map((_, i) => <DayBar key={i} day={i as Day} on={a.days.includes(i as Day)} minutes={a.minutes} onPress={() => set({ days: toggle(a.days, i as Day) })} />)}</View>}
      <Tabs label="Minutes a workout" testID="sources-minutes" value={String(a.minutes) as '20'} options={[{ id: '20', title: '20 min' }, { id: '30', title: '30 min' }, { id: '45', title: '45 min' }]} onChange={(m) => set({ minutes: Number(m) as Minutes })} />
      <View style={s.weekChart} accessibilityLiveRegion="polite">
        <View style={s.total}><Txt role="figureSmall">{total}</Txt><Txt role="strong">minutes a week</Txt></View>
        <Txt role="meta" tone="soft">The band marks the 30 to 60 minutes linked to a lower risk of early death.</Txt>
        <RangeBand from={30} to={60} max={120} unit=" min" ticks={[0, 30, 60, 90, 120]} you={total} height={S.s28} run="week" />
      </View>
      {a.days.length ? <View><Txt>{note.text}</Txt><SourceLink id={note.source} /></View> : null}
      {before && a.days.length === 2 ? <UndoLine text="Two workouts, and five-minute walks or stairs on other days." onUndo={() => { set(before); setBefore(null); }} testID="sources-ease-undo" />
        : a.days.length >= 5 && a.start !== 'regular' ? <Button label="Start with two, walk on the others" kind="soft" onPress={() => { setBefore({ days: a.days, snacks: a.snacks }); const days = [...a.days].sort((x, y) => x - y); set({ days: [days[0], days[3]], snacks: true }); }} testID="sources-ease" /> : null}
      <View style={[s.snack, { backgroundColor: c.raised }]}>
        <View style={s.snackRow}><View style={s.fill}><Txt role="strong">Five minutes on other days</Txt><Txt role="meta" tone="soft">A brisk walk, or the stairs.</Txt></View>
          <Switch testID="sources-snacks" accessibilityLabel="Five minutes on other days" value={a.snacks} onValueChange={(snacks) => set({ snacks })} trackColor={{ true: c.mark, false: c.ring }} thumbColor={c.page} /></View>
        <Open open={a.snacks}><Txt role="meta">In studies they improved fitness in inactive adults. They did not make legs stronger, so they add to your strength days.</Txt><SourceLink id="snacks" /></Open>
      </View>
    </>
  );
}

/** The first session, redrawn as answers change. Whatever just changed is lit for a moment. */
export function SessionList({ a, edits }: { a: Answers; edits: Edits }) {
  const moves = planMoves(a, edits), seen = useRef<string[]>(moves.map((m) => m.name)), [fresh, setFresh] = useState<string[]>([]), key = moves.map((m) => m.name).join('|');
  useEffect(() => { const names = key.split('|'); setFresh(names.filter((n) => !seen.current.includes(n))); seen.current = names; }, [key]);
  return <View accessibilityLiveRegion="polite" testID="sources-session">{moves.map((m) => <SessionRow key={m.part} name={m.name} works={m.works} fresh={fresh.includes(m.name)} />)}</View>;
}
function SessionRow({ name, works, fresh }: { name: string; works: string; fresh: boolean }) {
  const { palette: c, calm } = useLook(), t = useGrow(name, 1700), sweep = Math.min(1, t * 1.6), fade = calm ? 1 : 1 - Math.max(0, (t - 0.72) / 0.28);
  return (
    <View style={s.session}>
      {fresh ? <View style={s.sessionLight}><View style={[s.sessionSweep, { backgroundColor: c.wash, width: `${sweep * 100}%`, opacity: fade }]} /></View> : null}
      <Txt role="heading">{name}</Txt><Txt role="meta" tone="soft">{works}</Txt>
    </View>
  );
}

export function PlaceStep({ a, set, edits }: StepProps) {
  return (
    <>
      <Heading title="Where will you train?" why="We only choose movements you have the equipment for. A sturdy chair and a wall are enough to begin." />
      <Tabs label="Place" testID="sources-place" value={a.place} options={PLACES} onChange={(place: Place) => set({ place })} />
      <Open open={a.place !== 'gym'}>
        <View style={s.gear}><Txt role="metaStrong" tone="soft">At home I have</Txt><View style={s.chips}>{GEAR.map((g) => <Chip key={g.id} title={g.title} on={a.gear.includes(g.id)} onPress={() => set({ gear: toggle(a.gear, g.id) })} testID={`sources-gear-${g.id}`} />)}</View>{a.gear.length === 0 ? <Txt role="meta" tone="soft">Nothing selected is fine. Your own weight is enough to begin.</Txt> : null}</View>
      </Open>
      <View style={s.block}><Txt role="metaStrong" tone="soft">Your first workout</Txt><SessionList a={a} edits={edits} />{a.place === 'both' ? <Txt role="meta" tone="soft">Planned with what you have at home, so it works on any day. Machines are offered as swaps.</Txt> : null}</View>
      <View><Txt>Every workout covers legs, hips, chest and back, whatever you have.</Txt><SourceLink id="who" /></View>
    </>
  );
}

export function CareStep({ a, set, edits }: StepProps) {
  const { palette: c } = useLook(), changes = planMoves(a, edits).filter((m) => m.care), joints = a.care.includes('knees') || a.care.includes('hips'), left = leftOut(a), pause = a.changing === 'yes' || a.changing === 'unsure';
  return (
    <>
      <Heading title="Anything we should be careful with?" why="We use this to choose kinder movements, and to hold your first workout if something is new or getting worse. You can skip it or change it later." />
      <View style={s.chips}>
        {CARE.map((x) => <Chip key={x.id} title={x.title} on={a.care.includes(x.id)} onPress={() => { const care = toggle(a.care, x.id); set({ care, careNone: false, changing: care.length ? a.changing : null }); }} testID={`sources-care-${x.id}`} />)}
        <Chip title="Nothing right now" on={a.careNone} onPress={() => set({ careNone: !a.careNone, care: [], changing: null })} testID="sources-care-none" />
      </View>
      <Open open={a.care.length > 0}>
        <View style={s.gear}>
          <Txt role="strong">Is it new, severe or getting worse?</Txt>
          <Tabs<Changing | 'unset'> label="Is it new, severe or getting worse?" testID="sources-changing" value={a.changing ?? 'unset'} options={[{ id: 'no', title: 'No' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' }]} onChange={(x) => x !== 'unset' && set({ changing: x })} />
        </View>
      </Open>
      {pause ? <Notice text="Please have it checked by a doctor before you train that area. We will keep your plan ready, and your first workout will wait for you." /> : null}
      {a.care.length > 0 ? (
        <View style={s.block} accessibilityLiveRegion="polite">
          <Txt role="metaStrong" tone="soft">What changes</Txt>
          {changes.length ? changes.map((m) => <View key={m.part} style={s.change}><Icon name="check" size="inline" color={c.mark} /><View style={s.fill}><Txt role="strong">{m.name}</Txt><Txt role="meta" tone="soft">{m.care}</Txt></View></View>) : left ? null : <Txt>We did not need to change a movement. Keep to a range that feels comfortable, and swap or leave out any that does not.</Txt>}{left ? <Txt>{left}</Txt> : null}
        </View>
      ) : null}
      {joints ? <View><Txt>If yours is osteoarthritis, guidelines name exercise as core care. We adjust the movement and keep you moving.</Txt><SourceLink id="arthritis" /></View> : null}
      {a.careNone ? <Txt>Good. You can add something at any time from your plan.</Txt> : null}
    </>
  );
}

export function Notice({ text }: { text: string }) {
  const { palette: c } = useLook();
  return <View style={[s.notice, { backgroundColor: c.notice }]} accessibilityLiveRegion="polite"><Icon name="info" size="standard" color={c.onNotice} /><Label role="body" color={c.onNotice} style={s.fill}>{text}</Label></View>;
}

const YESNO = [{ id: 'no', title: 'No' }, { id: 'yes', title: 'Yes' }] as const;
const yes = (value: boolean | null): 'yes' | 'no' | 'unset' => (value === null ? 'unset' : value ? 'yes' : 'no');
export function SafetyStep({ a, set }: StepProps) {
  const [signs, setSigns] = useState(false), done = a.symptoms !== null && a.condition !== null, hold = holdFirst(a);
  return (
    <>
      <Heading title="Two questions before you begin" why="Sports-medicine guidance uses these to decide who should speak to a doctor first. You can skip them. Form cannot assess symptoms." />
      <View style={s.ask}><Txt role="lead">Do you get chest pain, fainting, dizziness or unusual shortness of breath, at rest or with effort?</Txt><Tabs<'yes' | 'no' | 'unset'> label="Symptoms with effort" testID="sources-symptoms" value={yes(a.symptoms)} options={YESNO} onChange={(x) => set({ symptoms: x === yes(a.symptoms) ? null : x === 'yes' })} /></View>
      <View style={s.ask}><Txt role="lead">Have you been told you have heart disease, diabetes or another metabolic disease, or kidney disease?</Txt><Tabs<'yes' | 'no' | 'unset'> label="Known conditions" testID="sources-condition" value={yes(a.condition)} options={YESNO} onChange={(x) => set({ condition: x === yes(a.condition) ? null : x === 'yes' })} /></View>
      {a.symptoms || a.condition ? <Notice text="Please talk to a doctor before your first workout. You can finish your plan now, and it will wait until you are ready." />
        : done ? <Txt>{hold ? 'Thank you. Because of your earlier answer, your first workout will still wait until you have had that checked.' : 'Thank you. Guidance says people who answer this way can usually start gently. If you are unsure, ask a doctor.'}</Txt> : null}
      <SourceLink id="riebe" />
      <Pressable testID="sources-signs" accessibilityRole="button" aria-expanded={signs} onPress={() => setSigns((x) => !x)} style={s.disclose}><Txt role="strong" style={s.fill}>When to stop and get help</Txt><Icon name={signs ? 'chevron-up' : 'chevron-down'} size="standard" color={useLook().palette.ink} /></Pressable>
      <Open open={signs}><StopSigns /></Open>
    </>
  );
}
export function StopSigns() {
  const { palette: c } = useLook();
  return <View style={s.signs}>{STOP_SIGNS.map((group) => <View key={group.text} style={s.signGroup}><Txt role="strong">{group.text}</Txt>{group.signs.map((x) => <View key={x} style={s.sign}><View style={[s.signDot, { backgroundColor: c.ink }]} /><Txt style={s.fill}>{x}</Txt></View>)}</View>)}</View>;
}

export function AgeStep({ a, set }: StepProps) {
  const list = useList();
  return (
    <>
      <Heading title="How old are you?" lead="It decides which studies you are shown, here, in your reasons and while you rest. It does not limit your plan." why="What was found in people of 70 says more to someone of 70. That is all we use it for, and you can skip it." />
      <View style={list} accessibilityRole="radiogroup">{AGES.map((x) => <Answer key={x.id} title={x.title} because={x.because} source={x.source} on={a.age === x.id} onPress={() => set({ age: x.id })} testID={`sources-age-${x.id}`} />)}</View>
      <Txt role="meta" tone="soft">We have not asked for your height or weight, because this plan does not use them.</Txt>
    </>
  );
}

/** What the answers have built so far. Whatever changed last is underlined as it arrives. */
export function PlanLine({ a, onPress }: { a: Answers; onPress: () => void }) {
  const { width } = useWindowDimensions(), { palette: c } = useLook(), text = [`${a.days.length ? spokenDays(a.days) : 'No days yet'}`, `${a.minutes} min`, ...(width < SIZE.narrow ? [] : [`${planMoves(a).length} movements`])].join(' · '), t = useGrow(`${text}${a.place}${a.gear.join()}${a.care.join()}`, 700);
  return (
    <Pressable testID="sources-so-far" accessibilityRole="button" accessibilityLabel={`Your plan so far: ${text}. Review your answers`} onPress={onPress} style={s.soFar}>
      <View style={s.soFarText}><Txt role="metaStrong" center>{text}</Txt><View style={[s.soFarLine, { backgroundColor: c.mark, width: `${t * 100}%` }]} /></View>
      <Icon name="chevron-up" size="status" color={c.ink} />
    </Pressable>
  );
}

export type { SourceId };
const s = StyleSheet.create({
  fill: { flex: 1 }, list: { gap: S.s8 }, listShort: { gap: S.s2, marginTop: -S.s12 }, listTall: { gap: S.s14 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s8 }, gear: { gap: S.s10, paddingTop: S.s16 }, block: { gap: S.s6 },
  lookShort: { padding: S.s8, gap: S.s6 }, specimenShort: { paddingVertical: S.s8 },
  look: { borderRadius: R.block, padding: S.s12, gap: S.s12 }, lookHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.s8, paddingTop: S.s4 }, specimen: { borderRadius: R.field, padding: S.s16 }, sample: { gap: S.s4 },
  days: { flexDirection: 'row', gap: S.s6 }, day: { flex: 1, alignItems: 'center', gap: S.s6 }, dayBar: { alignSelf: 'stretch', height: SIZE.dayTall, borderRadius: S.s14, overflow: 'hidden', justifyContent: 'flex-end' }, dayFill: { borderRadius: S.s14 }, dayName: { position: 'absolute', left: 0, right: 0, bottom: S.s8, alignItems: 'center', gap: S.s4 },
  weekChart: { gap: S.s4 }, total: { flexDirection: 'row', alignItems: 'baseline', gap: S.s8 }, snack: { borderRadius: R.block, paddingHorizontal: S.s20, paddingVertical: S.s12 }, snackRow: { flexDirection: 'row', alignItems: 'center', gap: S.s12 },
  session: { paddingVertical: S.s2 }, sessionLight: { position: 'absolute', top: 0, bottom: 0, left: -S.s12, right: -S.s12 }, sessionSweep: { flex: 1, borderRadius: S.s14 },
  change: { flexDirection: 'row', gap: S.s12, paddingVertical: S.s6 }, notice: { borderRadius: R.block, padding: S.s16, flexDirection: 'row', gap: S.s12 }, ask: { gap: S.s12 },
  disclose: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center' }, signGroup: { gap: S.s6 }, signs: { gap: S.s16, paddingBottom: S.s8 }, sign: { flexDirection: 'row', gap: S.s12 }, signDot: { width: S.s6, height: S.s6, borderRadius: R.full, marginTop: S.s10 },
  soFar: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.s8 }, soFarText: { flexShrink: 1 }, soFarLine: { height: SIZE.stroke, borderRadius: R.full, marginTop: S.s2 },
});
