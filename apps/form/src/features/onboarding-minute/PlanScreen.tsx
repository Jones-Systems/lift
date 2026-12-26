// The honest first plan. The same sentence returns as the list of what the plan assumed: dashed words are still
// guesses, and tapping any word changes it right here while the workout underneath remakes itself.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { Counter, LookSwitch } from './Counter';
import { MoveFigure } from './figure/MoveFigure';
import {
  areaPhrase, buildPlan, countLabel, doseLabel, LATER, loadLabel, needsCare, onFloor, stepLoad, tell, toolFor, upcoming,
  type Answers, type Draft, type Edits, type Field, type Kit, type LoadUnit, type Move, type PlannedMove, type SetPlan, type Weekday, type Worsening,
} from './model';
import { OptionPad } from './Options';
import { BoiledScene } from './scene/Kettle';
import { Mug } from './scene/Mug';
import { Sky } from './scene/Sky';
import { Sentence, type Part } from './Sentence';
import { color, layout, radius, space, stroke, target } from './tokens';
import { HelpDot, MainButton, Pop, QuietButton, Rise, RoundButton, Sheet, T, Tap, useLook, type Explain } from './ui';
import { CARE, GUESSES, REPS, URGENT } from './words';

const WHOLE: readonly Part[] = [
  'I’d\u00a0like', 'goal', '. I’ve\u00a0done', 'experience', '. I\u00a0can spare', 'minutes', ',', 'days', 'a week. I’ll\u00a0train', 'place', 'with', 'kit', '. Please go easy on', 'ease', '.',
];
const FIELDS: readonly Field[] = ['goal', 'experience', 'minutes', 'days', 'place', 'kit', 'ease'];
const BLOB = [color.sky[0][1], color.blueSoft, color.sky[0][2], color.leafSoft] as const;

export function PlanScreen({ draft, edits, setEdits, unit, setUnit, seconds, width, onTell, onWorsening, onExplain, onUrgent, onBack, onStart, initialField, initialMove }: {
  draft: Draft; edits: Edits; setEdits: (edits: Edits) => void; unit: LoadUnit; setUnit: (unit: LoadUnit) => void; seconds: number | null; width: number;
  onTell: <F extends Field>(field: F, value: Answers[F]) => void; onWorsening: (value: Worsening) => void;
  onExplain: (topic: Explain) => void; onUrgent: () => void; onBack: () => void; onStart: () => void;
  initialField: Field | null; initialMove: number | null;
}) {
  const look = useLook();
  const insets = useSafeAreaInsets();
  const [field, setField] = useState<Field | null>(initialField);
  const [hero, setHero] = useState<number>(layout.openArt);
  const [later, setLater] = useState(false);
  const plan = buildPlan(draft.answers, edits);
  const [open, setOpen] = useState<string | null>(initialMove === null ? null : plan.moves[initialMove]?.move.id ?? null);
  const guesses = FIELDS.filter((f) => !draft.told[f]).length;
  const change = useChange(plan.moves, plan.minutes);

  // A workout edited here stays edited; answers changed here remake everything the person has not touched.
  const change1 = <F extends Field>(f: F, value: Answers[F]) => { change.mark(buildPlan(tell(draft, f, value).answers, edits)); onTell(f, value); };
  const setSets = (move: Move, sets: readonly SetPlan[]) => setEdits({ ...edits, sets: { ...edits.sets, [move.id]: sets } });
  const swap = (from: PlannedMove, to: Move) => { setEdits({ ...edits, swaps: { ...edits.swaps, [from.slot]: to.id } }); setOpen(to.id); };

  // The picture shares its row with the headline, so the assumptions and the first moves share the first screen.
  const heroWidth = Math.min(width, layout.maxWidth) * (look.large ? 0.9 : 0.56);
  const days = upcoming(draft.answers.days, new Date().getDay() as Weekday, 0);
  return (
    <View style={[s.fill, { backgroundColor: look.cream }]} testID="minute-plan">
      <ScrollView style={s.fill} contentContainerStyle={{ paddingBottom: space.s32 }} showsVerticalScrollIndicator={false}>
        <View onLayout={(e) => setHero(e.nativeEvent.layout.height)}>
          {/* Drawn taller than its frame and cropped by it, so the headline has sky behind it and never the hills. */}
          <View style={[StyleSheet.absoluteFill, s.crop]}><Sky stage={3} width={width} height={hero * layout.heroCrop} still={look.still} plain={look.easy} /></View>
          <View style={s.curve}><Counter width={width}><View /></Counter></View>
          <View style={[s.top, { paddingTop: insets.top + space.s8 }]}>
            <RoundButton icon="arrow-left" label="Back" onPress={onBack} testID="minute-back" />
            <View style={s.fill} />
            <LookSwitch />
          </View>
          <View style={[s.hero, look.large && s.heroStack]}>
            <View style={look.large ? undefined : s.fill}>
              <T role={width < layout.narrow ? 'question' : 'title'} accessibilityRole="header">Your first plan</T>
              <T role="smallStrong">{seconds !== null && seconds < 180 ? `Ready in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.` : 'Ready when you are.'}</T>
            </View>
            <View style={s.boiled}><BoiledScene width={heroWidth} still={look.still} /></View>
          </View>
        </View>

        <Rise order={0} style={s.block}>
          <Sentence testID="minute-assumptions" draft={draft} parts={WHOLE} active={field} small onPick={(f) => setField((now) => (now === f ? null : f))} />
          <View style={s.note}>
            <T role="small" soft style={s.shrink}>
              {guesses ? `${guesses === 1 ? 'One dashed word is a guess' : `The ${guesses} dashed words are guesses`}. Tap any word to change it.` : 'All in your own words. Tap any to change it.'}
            </T>
            <HelpDot topic={GUESSES} onOpen={onExplain} />
          </View>
        </Rise>

        {field ? (
          <Rise from={space.s14} replay={field} style={[s.editor, { backgroundColor: look.easy ? look.cream : color.white, borderColor: look.edge }]}>
            <OptionPad field={field} draft={draft} onTell={change1} onWorsening={onWorsening} onExplain={onExplain} />
            {change.text ? <Pop when={change.text}><T role="smallStrong" tint={color.leaf} accessibilityLiveRegion="polite">{change.text}</T></Pop> : null}
            <QuietButton label="Done" icon="check" filled onPress={() => setField(null)} testID="minute-edit-done" />
          </Rise>
        ) : null}

        {needsCare(draft.answers) ? <View style={s.block}><CareNote answers={draft.answers} onUrgent={onUrgent} /></View> : null}

        <Rise order={1} style={s.block}>
          <View style={s.row}>
            <T role="question" accessibilityRole="header" style={s.shrink}>{plan.name}</T>
            <Pop when={plan.minutes}><T role="option" tint={look.easy ? look.ink : color.action}>{`about ${plan.minutes} min`}</T></Pop>
          </View>
          <T role="body" soft>{plan.reason}</T>
        </Rise>
        <View style={s.moves}>
          {plan.moves.map((p, i) => (
            <Rise key={p.move.id} order={i + 1}>
              <MoveRow planned={p} kit={draft.answers.kit} blob={BLOB[i % BLOB.length]} open={open === p.move.id} fresh={change.fresh.includes(p.move.id)} unit={unit} setUnit={setUnit}
                onToggle={() => setOpen((now) => (now === p.move.id ? null : p.move.id))} onSets={(sets) => setSets(p.move, sets)}
                onSwap={(to) => swap(p, to)} onExplain={onExplain} />
            </Rise>
          ))}
        </View>

        <View style={s.block}>
          <T role="question" accessibilityRole="header">Coming up</T>
          <View style={s.week}>
            {days.map((d, i) => (
              <View key={d.offset} style={s.day}>
                <Mug size={layout.mug} full={i === 0} still={look.still} />
                <T role="smallStrong" center>{d.label}</T>
              </View>
            ))}
          </View>
          <T role="body" soft>{days.length === 1 ? 'One workout a week, whenever suits.' : 'The same workout each time to begin with, so it gets familiar. We change it as you go.'}</T>
        </View>

        <View style={s.block}>
          <Tap testID="minute-later" accessibilityRole="button" accessibilityState={{ expanded: later }} onPress={() => setLater((l) => !l)} style={s.laterHead}>
            <T role="question" style={s.fill}>What we didn’t ask</T>
            <Icon name={later ? 'chevron-up' : 'chevron-down'} size="nav" color={look.ink} />
          </Tap>
          {later ? LATER.map((l, i) => (
            <Rise key={l.ask} order={i} from={space.s8} style={s.laterRow}>
              <View style={[s.laterDot, { backgroundColor: color.sky[1][1] }]} />
              <View style={s.fill}><T role="bodyStrong">{l.ask}</T><T role="body" soft>{l.when}</T></View>
            </Rise>
          )) : <T role="body" soft>Height, weight, reminders, an account. We’ll ask when they matter, not before.</T>}
          <T role="small" soft>General fitness guidance, not medical advice. If something hurts, stop and swap it.</T>
        </View>
      </ScrollView>
      <View style={[s.foot, { backgroundColor: look.cream, paddingBottom: insets.bottom + space.s14 }]}>
        <MainButton label="See workout one" hint="Shows what’s in it. Nothing starts yet." onPress={onStart} testID="minute-see-workout" />
      </View>
    </View>
  );
}

/** Says in words what an edit just did, and which rows are new. */
function useChange(moves: readonly PlannedMove[], minutes: number) {
  const [state, setState] = useState<{ text: string; fresh: readonly string[] }>({ text: '', fresh: [] });
  const now = useRef({ moves, minutes });
  useEffect(() => { now.current = { moves, minutes }; });
  return {
    ...state,
    mark: (next: { moves: readonly PlannedMove[]; minutes: number }) => {
      const had = now.current.moves.map((m) => m.move), has = next.moves.map((m) => m.move);
      const added = has.filter((m) => !had.some((h) => h.id === m.id)), gone = had.filter((m) => !has.some((h) => h.id === m.id));
      const bits = [
        added.length ? `Added ${added.map((m) => m.name.toLowerCase()).join(', ')}.` : '',
        gone.length ? `Took out ${gone.map((m) => m.name.toLowerCase()).join(', ')}.` : '',
        next.minutes !== now.current.minutes ? `Now about ${next.minutes} minutes.` : '',
      ].filter(Boolean);
      setState({ text: bits.length ? bits.join(' ') : 'Noted. The moves still suit you, so they stay.', fresh: added.map((m) => m.id) });
    },
  };
}

/* ---------------- one movement ---------------- */

function MoveRow({ planned, kit, blob, open, fresh, unit, setUnit, onToggle, onSets, onSwap, onExplain }: {
  planned: PlannedMove; kit: readonly Kit[]; blob: string; open: boolean; fresh: boolean; unit: LoadUnit; setUnit: (unit: LoadUnit) => void;
  onToggle: () => void; onSets: (sets: readonly SetPlan[]) => void; onSwap: (move: Move) => void; onExplain: (topic: Explain) => void;
}) {
  const look = useLook();
  const { move, sets } = planned;
  const tool = toolFor(move, kit);
  const [pickSet, setPickSet] = useState(0);
  const [swapping, setSwapping] = useState(false);
  const index = Math.min(pickSet, sets.length - 1);
  const set = sets[index];
  const step = move.unit === 'steps' ? 5 : move.unit === 'seconds' ? 5 : 1;
  const update = (patch: Partial<SetPlan>) => onSets(sets.map((x, i) => (i === index ? { ...x, ...patch } : x)));
  return (
    <View testID={`minute-move-${move.id}`} style={[s.move, open && { backgroundColor: look.easy ? look.cream : color.white }, look.easy && { borderWidth: stroke.thin, borderColor: look.edge }]}>
      <Tap accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${move.name}. ${doseLabel(planned, unit)}`}
        accessibilityHint={open ? 'Closes the details' : 'Shows how to do it, every set, and swaps'} onPress={onToggle} style={s.moveHead} testID={`minute-move-${move.id}-toggle`}>
        {open ? null : (
          <View style={[s.blob, { backgroundColor: blob }]}><MoveFigure art={move.art} size={layout.rowArt} playing={false} still={look.still} ground={onFloor(move)} tool={tool} /></View>
        )}
        <View style={s.fill}>
          <View style={s.row}>
            <T role={open ? 'title' : 'option'} style={s.shrink}>{move.name}</T>
            {fresh ? <View style={s.fresh}><T role="smallStrong" tint={color.white}>New</T></View> : null}
          </View>
          <T role="body" soft>{doseLabel(planned, unit)}</T>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="nav" color={look.ink} />
      </Tap>
      {open ? (
        <Rise from={space.s14} style={s.detail}>
          <View style={[s.openArt, { backgroundColor: blob }]}>
            <MoveFigure art={move.art} size={layout.openArt} playing={!look.still} still={look.still} tool={tool} />
          </View>
          <T role="bodyStrong">{move.setup}</T>
          {move.cues.map((cue, i) => (
            <View key={cue} style={s.cue}>
              <View style={s.cueDot}><T role="smallStrong" tint={color.white}>{String(i + 1)}</T></View>
              <T style={s.fill}>{cue}</T>
            </View>
          ))}
          <T role="body" soft>{planned.why}</T>

          <View style={s.row}>
            <T role="question" accessibilityRole="header">Your sets</T>
            {move.unit ? null : <HelpDot topic={REPS} onOpen={onExplain} />}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>
            {sets.map((x, i) => {
              const on = i === index;
              return (
                <Tap key={i} testID={`minute-set-${i}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setPickSet(i)}
                  accessibilityLabel={`Set ${i + 1}: ${countLabel(move, x)}${move.weighted ? `, ${x.load === null ? 'light' : loadLabel(x.load, unit)}` : ', bodyweight'}`}
                  style={[s.set, { backgroundColor: on ? look.ink : look.creamDeep }]}>
                  <T role="small" tint={on ? color.onInk : look.inkSoft}>{`Set ${i + 1}`}</T>
                  <Pop when={x.count}><T role="question" tint={on ? color.onInk : look.ink}>{String(x.count)}</T></Pop>
                  <T role="small" tint={on ? color.onInk : look.inkSoft}>{move.weighted ? (x.load === null ? 'light' : loadLabel(x.load, unit)) : move.unit ?? 'reps'}</T>
                </Tap>
              );
            })}
            {sets.length < 5 ? (
              <Tap testID="minute-set-add" accessibilityRole="button" accessibilityLabel="Add a set" onPress={() => { onSets([...sets, sets[sets.length - 1]]); setPickSet(sets.length); }}
                style={[s.set, s.setAdd, { borderColor: look.inkSoft }]}>
                <Icon name="plus" size="nav" color={look.ink} />
              </Tap>
            ) : null}
          </ScrollView>
          <Stepper label={move.unit === 'steps' ? 'Steps' : move.unit === 'seconds' ? 'Seconds' : 'Reps'} value={String(set.count)} testID="minute-count"
            onStep={(by) => update({ count: Math.min(60, Math.max(step === 1 ? 1 : step, set.count + by * step)) })} />
          {move.weighted ? (
            <>
              <Stepper label="Weight" value={set.load === null ? 'Light' : loadLabel(set.load, unit)} testID="minute-load" onStep={(by) => update({ load: stepLoad(set.load, by, unit) })} />
              <View style={s.row}>
                <T role="small" soft style={s.fill}>“Light” means the easiest one you have. You choose on the day.</T>
                <Tap testID="minute-unit" accessibilityRole="button" accessibilityLabel={`Weights in ${unit === 'kg' ? 'kilograms' : 'pounds'}. Switch`} onPress={() => setUnit(unit === 'kg' ? 'lb' : 'kg')}
                  style={[s.unit, { backgroundColor: look.creamDeep }]}><T role="smallStrong">{unit === 'kg' ? 'Use lb' : 'Use kg'}</T></Tap>
              </View>
            </>
          ) : null}
          <View style={s.actions}>
            {planned.swaps.length ? <QuietButton label="Swap this move" icon="refresh-cw" filled onPress={() => setSwapping((v) => !v)} testID="minute-swap" /> : null}
            {sets.length > 1 ? <QuietButton label={`Remove set ${index + 1}`} onPress={() => onSets(sets.filter((_, i) => i !== index))} testID="minute-set-remove" /> : null}
          </View>
          {swapping && planned.swaps.length ? (
            <Rise from={space.s8} style={s.swaps}>
              {planned.swaps.map((m) => (
                <Tap key={m.id} testID={`minute-swap-${m.id}`} accessibilityRole="button" accessibilityLabel={`Swap to ${m.name}. Good for ${m.gives}`} onPress={() => onSwap(m)}
                  style={[s.swapRow, { backgroundColor: look.creamDeep }]}>
                  <MoveFigure art={m.art} size={layout.sheetArt} playing={false} still={look.still} ground={onFloor(m)} tool={toolFor(m, kit)} />
                  <View style={s.fill}><T role="option">{m.name}</T><T role="small" soft>{`Good for ${m.gives}`}</T></View>
                </Tap>
              ))}
            </Rise>
          ) : null}
        </Rise>
      ) : null}
    </View>
  );
}

function Stepper({ label, value, onStep, testID }: { label: string; value: string; onStep: (by: 1 | -1) => void; testID: string }) {
  return (
    <View style={s.stepper}>
      <T role="bodyStrong" style={s.fill}>{label}</T>
      <RoundButton icon="minus" label={`Less: ${label}`} soft onPress={() => onStep(-1)} testID={`${testID}-less`} />
      <View style={s.stepValue} accessibilityLiveRegion="polite"><Pop when={value}><T role="question" center>{value}</T></Pop></View>
      <RoundButton icon="plus" label={`More: ${label}`} soft onPress={() => onStep(1)} testID={`${testID}-more`} />
    </View>
  );
}

/* ---------------- safety ---------------- */

export function CareNote({ answers, onUrgent }: { answers: Answers; onUrgent: () => void }) {
  return (
    <Rise from={space.s14} style={s.care}>
      <View testID="minute-care" accessibilityLiveRegion="polite" style={s.careText}>
        <T role="question" tint={color.amberInk} accessibilityRole="header">{CARE.title}</T>
        <T tint={color.amberInk}>{CARE.body(areaPhrase((answers.ease ?? []).filter((a) => a !== 'floor')))}</T>
        <T tint={color.amberInk}>{CARE.after}</T>
      </View>
      <Tap testID="minute-urgent" accessibilityRole="button" onPress={onUrgent} style={s.careLink}><T role="option" tint={color.amberInk} style={s.underline}>When to get urgent care</T></Tap>
    </Rise>
  );
}

export function UrgentSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={URGENT.title} onClose={onClose} testID="minute-urgent-sheet">
      <T>{URGENT.lead}</T>
      {URGENT.flags.map((flag) => (
        <View key={flag} style={s.cue}><View style={s.flag} /><T style={s.fill}>{flag}</T></View>
      ))}
      <T role="small" soft>{URGENT.end}</T>
    </Sheet>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  underline: { textDecorationLine: 'underline' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: layout.gutter, minHeight: layout.topBar, zIndex: 1 },
  crop: { overflow: 'hidden' },
  hero: { flexDirection: 'row', alignItems: 'center', paddingLeft: layout.gutter, paddingBottom: space.s24 },
  heroStack: { flexDirection: 'column', alignItems: 'flex-start' },
  boiled: { alignSelf: 'flex-end', marginTop: -space.s24 },
  curve: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  block: { paddingHorizontal: layout.gutter, paddingTop: space.s12, gap: space.s6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s8, flexWrap: 'wrap', justifyContent: 'flex-start' },
  note: { flexDirection: 'row', alignItems: 'center' },
  editor: { marginHorizontal: space.s12, marginTop: space.s4, padding: space.s14, gap: space.s12, borderRadius: radius.sheet, borderWidth: stroke.thin },
  moves: { paddingHorizontal: space.s12, paddingTop: space.s10, gap: space.s4 },
  move: { borderRadius: radius.sheet, padding: space.s8 },
  moveHead: { flexDirection: 'row', alignItems: 'center', gap: space.s14, minHeight: target.comfy, paddingRight: space.s8 },
  blob: { width: layout.rowArt, height: layout.rowArt, borderRadius: radius.tile + space.s4, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fresh: { backgroundColor: color.leaf, borderRadius: radius.pill, paddingHorizontal: space.s8 },
  detail: { gap: space.s12, paddingHorizontal: space.s8, paddingTop: space.s8, paddingBottom: space.s12 },
  openArt: { alignItems: 'center', borderRadius: radius.sheet, paddingVertical: space.s4, overflow: 'hidden' },
  cue: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' },
  cueDot: { width: space.s24, height: space.s24, borderRadius: radius.pill, backgroundColor: color.action, alignItems: 'center', justifyContent: 'center' },
  flag: { width: space.s8, height: space.s8, borderRadius: space.s4, backgroundColor: color.tomatoDeep, marginTop: space.s8 },
  sets: { gap: space.s8 },
  set: { minWidth: layout.disc, minHeight: layout.disc, borderRadius: radius.tile, paddingHorizontal: space.s12, paddingVertical: space.s8, alignItems: 'center', justifyContent: 'center' },
  setAdd: { borderWidth: stroke.thin, borderStyle: 'dashed' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  stepValue: { minWidth: layout.disc, alignItems: 'center' },
  unit: { minHeight: target.min, borderRadius: radius.pill, paddingHorizontal: space.s16, justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s4 },
  swaps: { gap: space.s8 },
  swapRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, borderRadius: radius.tile, padding: space.s8, minHeight: target.comfy },
  week: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s12, paddingVertical: space.s4 },
  day: { alignItems: 'center', gap: space.s4 },
  laterHead: { flexDirection: 'row', alignItems: 'center', minHeight: target.min },
  laterRow: { flexDirection: 'row', gap: space.s12, paddingBottom: space.s6 },
  laterDot: { width: space.s12, height: space.s12, borderRadius: radius.pill, marginTop: space.s6 },
  foot: { paddingHorizontal: layout.gutter, paddingTop: space.s6 },
  care: { backgroundColor: color.amberSoft, borderRadius: radius.tile, padding: space.s16, gap: space.s4 },
  careText: { gap: space.s6 },
  careLink: { minHeight: target.min, justifyContent: 'center', alignSelf: 'flex-start' },
});
