// The person's side of the table: one question at a time, each asked in the form that suits it.
import { useEffect, type ComponentType, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useFlow } from './flow';
import { AGES, AREAS, buildSession, DAY_LONG, DAY_MID, EXPERIENCES, GEAR, LIFTS, mainSets, MISSED, realWeight, soreNouns, WANTS, type Answers, type Gear, type Minutes, type Place, type ScreenId, type Unit } from './model';
import { gutter, useLook } from './theme';
import { Answer, Help, Laid, Pick, rise, T, TextLink } from './ui';
import { dim, space } from './tokens';

function Ask({ title, lead, help }: { title: string; lead?: string; help?: { about: string; text: string } }) {
  const f = useFlow();
  return (
    <View style={q.ask}>
      <View style={q.lead}>
        <T role="question" accessibilityRole="header" style={q.fill}>{title}</T>
        {help ? <Help about={help.about} testID="consult-help" onPress={() => f.open({ title: help.about.replace(/^./, (x) => x.toUpperCase()), testID: 'consult-help-sheet', body: <T role="body">{help.text}</T> })} /> : null}
      </View>
      {lead ? <T role="body" tone="soft">{lead}</T> : null}
    </View>
  );
}
const List = ({ children }: { children: ReactNode }) => <View style={q.list} accessibilityRole="radiogroup">{children}</View>;

function Reading() {
  const { a, set } = useFlow();
  return (
    <>
      <Ask title="First, is this comfortable to read?" lead="Try both. The whole page changes as you choose." />
      <List>
        <Answer testID="reading-standard" title="Yes, this is fine" detail="Standard size and softer color" selected={!a.easier} onPress={() => set({ easier: false })} />
        <Answer testID="reading-easier" order={1} title="Make it easier to see" detail="Larger, bolder, stronger contrast, less color" selected={a.easier} onPress={() => set({ easier: true })} />
      </List>
      <View style={q.specimen}>
        <T role="label" tone="soft">How an instruction will look</T>
        <T role="voice">Sit tall near the front of the chair. Press the floor away to stand, then lower slowly until you feel the seat.</T>
      </View>
    </>
  );
}

function WantQ() {
  const { a, set } = useFlow();
  return (
    <>
      <Ask title="What brings you here? I’d like to…" />
      <List>
        {WANTS.map((w, i) => <Answer key={w.id} order={i} voice testID={`want-${w.id}`} title={w.line} detail={w.detail} selected={a.want === w.id} onPress={() => set(a.want === w.id ? {} : { want: w.id, sign: null })} />)}
      </List>
    </>
  );
}

/** Experience is a matter of degree, so it is a scale to place yourself on rather than a list. */
function ExperienceQ() {
  const { a, set } = useFlow(), { c, reduce, large, width } = useLook();
  const at = EXPERIENCES.findIndex((e) => e.id === a.experience), chosen = EXPERIENCES[at];
  const span = width - gutter * 2 - 44, x = useSharedValue(Math.max(0, at)), shown = useSharedValue(at < 0 ? 0 : 1);
  useEffect(() => { if (at < 0) return; x.value = withTiming(at, { duration: reduce ? 0 : 420, easing: rise }); shown.value = withTiming(1, { duration: reduce ? 0 : 200 }); }, [at, reduce, shown, x]);
  const thumb = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x.value * (span / 2) }] }));
  const line = useAnimatedStyle(() => ({ width: x.value * (span / 2), opacity: shown.value }));
  return (
    <>
      <Ask title="How much strength training have you done?" lead={large ? undefined : 'Place yourself on the line. Close enough is enough.'} />
      {large ? (
        <List>{EXPERIENCES.map((e, i) => <Answer key={e.id} order={i} testID={`experience-${e.id}`} title={e.title} detail={e.detail} selected={a.experience === e.id} onPress={() => set({ experience: e.id })} />)}</List>
      ) : (
        <View style={q.block}>
          <View accessibilityRole="radiogroup">
            <View style={[q.rail, { backgroundColor: c.faint }]} /><Reanimated.View style={[q.rail, { backgroundColor: c.green }, line]} />
            <View style={q.stops}>
              {EXPERIENCES.map((e, i) => (
                <Pressable key={e.id} testID={`experience-${e.id}`} accessibilityRole="radio" accessibilityState={{ checked: a.experience === e.id }} aria-checked={a.experience === e.id} accessibilityLabel={`${e.title}. ${e.detail}`} onPress={() => set({ experience: e.id })}
                  style={[q.stop, i === 0 ? { alignItems: 'flex-start' } : i === 2 ? { alignItems: 'flex-end' } : null]}>
                  <View style={q.knobSpace}><View style={[q.knob, { borderColor: c.green, backgroundColor: c.wall }]} /></View>
                  <T role="strong" tone={a.experience === e.id ? 'green' : 'ink'} style={i === 1 ? q.mid : i === 2 ? q.right : undefined}>{e.short}</T>
                </Pressable>
              ))}
            </View>
            <Reanimated.View pointerEvents="none" style={[q.thumb, { backgroundColor: c.green }, thumb]} />
          </View>
          <View style={q.reading}>
            {chosen ? <Laid key={chosen.id}><T role="heading">{chosen.title}</T><T role="body" tone="soft">{chosen.detail}</T></Laid> : <T role="body" tone="soft">There’s no wrong place on it. It only sets how gently we begin.</T>}
          </View>
        </View>
      )}
    </>
  );
}

function PlaceQ() {
  const { a, set } = useFlow();
  const toggle = (id: Gear) => {
    if (id === 'none') { set({ gear: a.gear.includes('none') ? [] : ['none'] }); return; }
    const rest = a.gear.filter((g) => g !== 'none');
    set({ gear: rest.includes(id) ? rest.filter((g) => g !== id) : [...rest, id] });
  };
  /** Each place keeps its own list, so a look at the other one loses nothing. */
  const move = (place: Place) => { if (place !== a.place) set({ place, gear: a.gearAt[place] ?? (place === 'gym' ? ['dumbbells', 'machines', 'bench'] : []), gearAt: a.place ? { ...a.gearAt, [a.place]: a.gear } : a.gearAt }); };
  return (
    <>
      <Ask title="Where will you train, and what’s there?" help={{ about: 'equipment', text: 'You don’t need to buy anything. Without equipment we use a sturdy chair, a counter and the floor. The one thing that’s hard to train that way is pulling, so a band or a pair of dumbbells is the most useful first addition.' }} />
      <View style={q.block}>
        <View style={q.row} accessibilityRole="radiogroup">
          <Pick testID="place-home" style={q.fill} label="At home" selected={a.place === 'home'} onPress={() => move('home')} />
          <Pick testID="place-gym" style={q.fill} label="At a gym" selected={a.place === 'gym'} onPress={() => move('gym')} />
        </View>
        {a.place ? (
          <Laid key={a.place} style={q.under}>
            <T role="strong">{a.place === 'gym' ? 'What you’d like to use' : 'What you have within reach'}</T>
            <View style={q.wrap}>{GEAR[a.place].map((g) => <Pick key={g.id} many testID={`gear-${g.id}`} label={g.label} selected={a.gear.includes(g.id)} onPress={() => toggle(g.id)} />)}</View>
          </Laid>
        ) : null}
        {a.place && a.gear.length ? <Draft /> : null}
      </View>
    </>
  );
}
/** The first session as it stands, redrawn as equipment is chosen. Only the lines that change move. */
function Draft() {
  const { a } = useFlow(), { c } = useLook(), session = buildSession('A', a);
  return (
    <View style={q.draft} accessibilityLiveRegion="polite" testID="consult-draft">
      <T role="label" tone="soft">Your first session, as it stands</T>
      {session.rows.map((row, i) => (
        <Laid key={`${row.key}:${row.move.id}`} order={i} style={q.draftRow}>
          <View style={[q.draftMark, { backgroundColor: c.green }]} /><T role="note" style={q.fill}>{row.move.name}</T><T role="detail" tone="soft">{`${row.sets.length} × ${row.sets[0].reps}${row.move.unit === 'seconds' ? ' sec' : ''}`}</T>
        </Laid>
      ))}
    </View>
  );
}

/** The other unit, with every set the person changed carried over to the nearest real weight. */
function inUnit(a: Answers, unit: Unit): Partial<Answers> {
  if (unit === a.unit) return {};
  const carry = (weight: number | null) => (weight === null ? null : realWeight(unit === 'kg' ? weight * 0.4536 * 1.05 : weight * 1.05, unit));
  return { unit, sets: Object.fromEntries(Object.entries(a.sets).map(([key, sets]) => [key, sets.map((x) => ({ ...x, weight: carry(x.weight) }))])) };
}
function LiftQ() {
  const { a, set } = useFlow();
  return (
    <>
      <Ask title="What could you pick up comfortably today?" lead="Not your best. Something you’d lift without thinking." />
      <List>{LIFTS.map((l, i) => <Answer key={l.id} order={i} testID={`lift-${l.id}`} title={l.title} detail={l.detail} selected={a.lift === l.id} onPress={() => set({ lift: l.id })} />)}</List>
      <View style={[q.block, q.units]} accessibilityRole="radiogroup" accessibilityLabel="Units">
        <T role="label" tone="soft">Show weights in</T>
        <Pick testID="unit-lb" label="lb" spoken="Pounds" selected={a.unit === 'lb'} onPress={() => set(inUnit(a, 'lb'))} />
        <Pick testID="unit-kg" label="kg" spoken="Kilograms" selected={a.unit === 'kg'} onPress={() => set(inUnit(a, 'kg'))} />
      </View>
    </>
  );
}

const MINUTES: readonly Minutes[] = [20, 30, 45];
export function WeekPicker({ onDays, onMinutes, days, minutes }: { onDays: (days: number[]) => void; onMinutes: (m: Minutes) => void; days: readonly number[]; minutes: Minutes }) {
  const { width, large, c } = useLook(), wrap = large || width < 380;
  return (
    <>
      <View style={[q.days, wrap && q.daysWrap]}>
        {DAY_MID.map((d, i) => {
          const on = days.includes(i);
          return (
            <Pressable key={d} testID={`day-${i}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={DAY_LONG[i]} aria-checked={on} onPress={() => onDays(on ? days.filter((x) => x !== i) : [...days, i].sort((x, y) => x - y))}
              style={({ pressed }) => [q.day, wrap ? { width: dim.questions.weekPicker.width } : q.fill, { backgroundColor: on ? c.green : c.raised, borderColor: on ? c.green : c.edge, opacity: pressed ? 0.8 : 1 }]}>
              <T role="label" style={{ color: on ? c.onGreen : c.ink }} maxFontSizeMultiplier={1.3}>{d}</T>
            </Pressable>
          );
        })}
      </View>
      <View style={q.row} accessibilityRole="radiogroup" accessibilityLabel="Minutes each time">
        {MINUTES.map((m) => <Pick key={m} testID={`minutes-${m}`} style={[q.fill, q.slim]} label={`${m} min`} spoken={`${m} minutes`} selected={minutes === m} onPress={() => onMinutes(m)} />)}
      </View>
    </>
  );
}

/** Three of the chosen days with room between them. */
const three = (days: readonly number[]) => days.reduce<number[]>((kept, d) => (kept.length < 3 && (!kept.length || d - kept[kept.length - 1] > 1) ? [...kept, d] : kept), []);
function WeekQ() {
  const { a, set, cite } = useFlow(), { c, reduce } = useLook();
  const total = a.days.length * a.minutes, top = 180, share = useSharedValue(0);
  useEffect(() => { share.value = withTiming(Math.min(1, total / top), { duration: reduce ? 0 : 520, easing: rise }); }, [reduce, share, total]);
  const fill = useAnimatedStyle(() => ({ width: `${share.value * 100}%` }));
  return (
    <>
      <Ask title="Which days suit you?" lead="Choose days, then how long each time." />
      <View style={q.block}>
        <WeekPicker days={a.days} minutes={a.minutes} onDays={(days) => set({ days })} onMinutes={(minutes) => set({ minutes })} />
        <View style={q.scale} accessible accessibilityLabel={`${total} minutes a week. Long-term studies link 30 to 60 minutes with better health.`}>
          <View style={q.scaleHead}><T role="heading">{total} minutes a week</T><Help about="minutes a week" testID="consult-minutes-help" onPress={() => cite(['minutes', 'some'], 'It’s a reason to take small amounts seriously.')} /></View>
          <View style={[q.scaleTrack, { backgroundColor: c.faint }]}>
            <Reanimated.View style={[q.scaleFill, { backgroundColor: c.green }, fill]} />
          </View>
          <View style={q.scaleBandRow}><View style={[q.scaleBand, { backgroundColor: c.ink }]} /></View>
          <T role="detail" tone="soft">Marked: 30 to 60 minutes, the range linked with better health in long-term studies.</T>
          {a.days.length > 4 ? <TextLink testID="week-three" label="Start with three days instead" onPress={() => set({ days: three(a.days) })} /> : null}
        </View>
      </View>
    </>
  );
}

function MissedQ() {
  const { a, set } = useFlow();
  return (
    <>
      <Ask title="Everyone misses a week sometimes. What should we do then?" />
      <List>{MISSED.map((m, i) => <Answer key={m.id} order={i} testID={`missed-${m.id}`} title={m.title} detail={m.detail} selected={a.missed === m.id} onPress={() => set({ missed: m.id })} />)}</List>
      <Gap />
    </>
  );
}

/** Five weeks of sessions with one missed, drawn to show what the answer does to the week after. */
function Gap() {
  const { a } = useFlow(), { c } = useLook(), perWeek = Math.max(1, Math.min(4, a.days.length)), sets = mainSets(a);
  return (
    <View style={q.gap} accessible accessibilityLabel={a.missed === 'ease' ? 'After the missed week, the first session is shorter, then sessions return to full length.' : 'After the missed week, sessions carry on at full length.'}>
      {[1, 2, 3, 4, 5].map((week) => (
        <View key={week} style={q.gapWeek}>
          <View style={q.gapBars}>
            {Array.from({ length: perWeek }, (_, i) => {
              const eased = a.missed === 'ease' && week === 4 && i === 0, missed = week === 3;
              return <Bar key={i} height={missed ? 4 : eased ? (76 / sets) * (sets - 1) : 76} color={missed ? c.soft : eased ? c.ink : c.green} order={week + i} />;
            })}
          </View>
          <T role="detail" tone="soft" maxFontSizeMultiplier={1.2} style={q.mid}>{week === 3 ? 'Missed' : `Week ${week}`}</T>
        </View>
      ))}
    </View>
  );
}
function Bar({ height, color, order }: { height: number; color: string; order: number }) {
  const { reduce } = useLook(), h = useSharedValue(reduce ? height : 4);
  useEffect(() => { h.value = reduce ? height : withDelay(order * 45, withTiming(height, { duration: 460, easing: rise })); }, [h, height, order, reduce]);
  const grown = useAnimatedStyle(() => ({ height: h.value }));
  return <Reanimated.View style={[q.gapBar, { backgroundColor: color }, grown]} />;
}

function CarefulQ() {
  const { a, set } = useFlow(), sore = a.want === 'joint';
  return (
    <>
      <Ask title={sore ? 'You mentioned a sore joint. Which one?' : 'Is there anything we should be careful with?'} lead={sore ? 'Add anything else we should be careful with.' : 'Old injuries, sore spots, surgery. Choose any.'} help={{ about: 'this question', text: 'Your answer changes which movements go into the plan, and where it changes one, the plan says so beside it. It isn’t a diagnosis. You can skip it now and answer later, and you decide at the end whether it’s kept with your plan.' }} />
      <View style={[q.block, q.wrap]}>
        {AREAS.map((x) => {
          const on = a.areas.includes(x.id);
          return <Pick key={x.id} many testID={`area-${x.id}`} label={x.label} selected={on} onPress={() => { const areas = on ? a.areas.filter((y) => y !== x.id) : [...a.areas, x.id]; set({ areas, areasDone: areas.length ? 'some' : null, worsening: !areas.length || a.worsening === 'no' ? null : a.worsening }); }} />;
        })}
      </View>
      {sore ? null : <View style={[q.list, q.apart]}><Answer testID="area-none" title="Nothing at the moment" selected={a.areasDone === 'none'} onPress={() => set({ areas: [], areasDone: a.areasDone === 'none' ? null : 'none', worsening: null })} /></View>}
    </>
  );
}

function CheckQ() {
  const { a, set } = useFlow(), nouns = soreNouns(a);
  return (
    <>
      <Ask title={nouns ? 'Is any of it new, severe or getting worse?' : 'Has your balance changed recently?'} lead={nouns ? `About your ${nouns}. New, severe or worsening pain should be seen by a clinician before you train it.` : 'A new change in balance should be seen by a clinician before you train.'} />
      <List>
        <Answer testID="check-no" title="No, it’s been like this a while" selected={a.worsening === 'no'} onPress={() => set({ worsening: 'no' })} />
        <Answer testID="check-yes" order={1} title="Yes" selected={a.worsening === 'yes'} onPress={() => set({ worsening: 'yes' })} />
        <Answer testID="check-unsure" order={2} title="I’m not sure" selected={a.worsening === 'unsure'} onPress={() => set({ worsening: 'unsure' })} />
      </List>
    </>
  );
}

function HealthQ() {
  const { a, set } = useFlow(), { height } = useLook(), role = height < 740 ? 'note' : 'voice';
  return (
    <>
      <Ask title="Does either of these apply to you?" help={{ about: 'this question', text: 'It decides one thing: whether we suggest seeing a doctor before the first session. Form doesn’t diagnose or treat anything and doesn’t replace a clinician. You can skip it, and you decide at the end whether it’s kept with your plan.' }} />
      <View style={[q.block, q.conditions]}>
        <T role={role}>Heart disease, kidney disease, or a metabolic condition such as diabetes.</T>
        <T role={role}>Chest discomfort, dizziness or unusual breathlessness, at rest or when you’re active.</T>
      </View>
      <List>
        <Answer testID="health-no" title="No, neither" selected={a.health === 'no'} onPress={() => set({ health: 'no' })} />
        <Answer testID="health-yes" order={1} title="Yes, at least one" selected={a.health === 'yes'} onPress={() => set({ health: 'yes' })} />
      </List>
    </>
  );
}

function AgeQ() {
  const { a, set } = useFlow();
  return (
    <>
      <Ask title="What’s your age group?" lead="The last question." />
      <List>{AGES.map((g, i) => <Answer key={g.id} order={i} testID={`age-${g.id}`} title={g.label} selected={a.age === g.id} onPress={() => set({ age: g.id })} />)}</List>
    </>
  );
}

export const QUESTION: Partial<Record<ScreenId, ComponentType>> = {
  reading: Reading, want: WantQ, experience: ExperienceQ, place: PlaceQ, lift: LiftQ, week: WeekQ, missed: MissedQ, careful: CarefulQ, 'careful-check': CheckQ, health: HealthQ, age: AgeQ,
};

const q = StyleSheet.create({
  fill: { flex: 1 }, ask: { paddingHorizontal: gutter, gap: space.s8, marginBottom: space.s14 }, lead: { flexDirection: 'row', alignItems: 'center', gap: space.s10 },
  list: { paddingHorizontal: gutter - 14, gap: space.s2 }, block: { paddingHorizontal: gutter, gap: space.s14 }, row: { flexDirection: 'row', gap: space.s10 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s10 }, under: { gap: space.s12, marginTop: space.s6 },
  apart: { marginTop: space.s14 }, specimen: { marginTop: space.s20, paddingHorizontal: gutter, gap: space.s6 },
  rail: { position: 'absolute', left: dim.questions.rail.left, right: dim.questions.rail.right, top: dim.questions.rail.top, height: dim.questions.rail.height, borderRadius: dim.questions.rail.borderRadius }, stops: { flexDirection: 'row', justifyContent: 'space-between' }, stop: { width: dim.questions.stop.width, alignItems: 'center', minHeight: dim.questions.stop.minHeight, gap: space.s6 },
  knobSpace: { width: dim.questions.knobSpace.width, height: dim.questions.knobSpace.height, alignItems: 'center', justifyContent: 'center' }, knob: { width: dim.questions.knob.width, height: dim.questions.knob.height, borderRadius: dim.questions.knob.borderRadius, borderWidth: dim.questions.knob.borderWidth }, thumb: { position: 'absolute', left: dim.questions.thumb.left, top: dim.questions.thumb.top, width: dim.questions.thumb.width, height: dim.questions.thumb.height, borderRadius: dim.questions.thumb.borderRadius },
  mid: { textAlign: 'center' }, right: { textAlign: 'right' }, reading: { minHeight: dim.questions.reading.minHeight, marginTop: space.s10, justifyContent: 'center' },
  units: { flexDirection: 'row', alignItems: 'center', marginTop: space.s10, gap: space.s10 },
  days: { flexDirection: 'row', gap: dim.questions.days.gap }, daysWrap: { flexWrap: 'wrap', gap: space.s8 }, day: { minHeight: dim.questions.day.minHeight, borderRadius: dim.questions.day.borderRadius, borderWidth: dim.questions.day.borderWidth, alignItems: 'center', justifyContent: 'center' }, slim: { paddingHorizontal: space.s6 },
  scale: { gap: space.s6, marginTop: space.s4 }, scaleHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, scaleTrack: { height: dim.questions.scaleTrack.height, borderRadius: dim.questions.scaleTrack.borderRadius, overflow: 'hidden' }, scaleFill: { height: dim.questions.scaleFill.height, borderRadius: dim.questions.scaleFill.borderRadius },
  scaleBandRow: { height: dim.questions.scaleBandRow.height }, scaleBand: { position: 'absolute', left: `${(30 / 180) * 100}%`, width: `${(30 / 180) * 100}%`, height: dim.questions.scaleBand.height, borderRadius: dim.questions.scaleBand.borderRadius },
  draft: { gap: space.s4, marginTop: space.s4 }, draftRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, draftMark: { width: dim.questions.draftMark.width, height: dim.questions.draftMark.height, borderRadius: dim.questions.draftMark.borderRadius },
  gap: { flexDirection: 'row', paddingHorizontal: gutter, marginTop: space.s26, gap: space.s6 }, gapWeek: { flex: 1, gap: space.s8 }, gapBars: { height: dim.questions.gapBars.height, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: space.s4 }, gapBar: { width: dim.questions.gapBar.width, borderRadius: dim.questions.gapBar.borderRadius },
  conditions: { marginBottom: space.s12 },
});
