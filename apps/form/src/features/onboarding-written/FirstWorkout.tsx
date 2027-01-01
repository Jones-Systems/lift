// The way through the first workout. A warm-up comes first, then each movement with its figure, points and sets. Nothing is
// timed until a set is logged, anything that hurts can be changed on the spot, and finishing writes a line into the plan.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MovementPlate, preloadFigure } from './figure/MovementPlate';
import { hasFigure } from './figure/movements';
import { lower } from './copy';
import { css, useReading, Words } from './look';
import { dateText, DAY_NAME, firstWorkout, gentler, minutesText, upcoming, warmUp, type Answers, type PlanRow, type SlotId } from './model';
import { Choice, Forward, IconTap, Quiet, Sheet } from './parts';
import { rememberTap, Sentence } from './Sentence';
import { size, sp, time } from './tokens';

export type Finished = Readonly<{ sets: number; date: Date; felt: 'fine' | 'hard' | 'hurt' | null; /** The movement that hurt, if they said which. */ hurt: { slot: SlotId; name: string } | null }>;
/** Kept by the page around it, so leaving the workout to read the plan loses nothing. */
export type Progress = Readonly<{ warming: boolean; ticked: readonly string[]; at: number; done: Readonly<Record<string, number>>; skipped: readonly string[]; /** Named through "Something hurts", so they can be named again at the end. */ sore: readonly { slot: SlotId; name: string }[] }>;
export const NOT_STARTED: Progress = { warming: true, ticked: [], at: 0, done: {}, skipped: [], sore: [] };
type Props = { progress: Progress; setProgress: (next: Progress) => void; onFigure: () => void; a: Answers; setAnswers: (next: Answers) => void; onUrgent: () => void; onLeave: () => void; onDone: (done: Finished) => void };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const sets = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;
const FELT = [{ id: 'fine', label: 'Fine' }, { id: 'hard', label: 'Hard' }, { id: 'hurt', label: 'Something hurt' }] as const;

export function FirstWorkout({ progress, setProgress, onFigure, a, setAnswers, onUrgent, onLeave, onDone }: Props) {
  const { c, calm, compact, large } = useReading(), insets = useSafeAreaInsets(), warm = warmUp(a), { ticked, at, done, skipped } = progress, warming = progress.warming && warm.length > 0, rows = firstWorkout(a).filter((r) => !r.held && !r.out && !skipped.includes(r.slot));
  const put = (patch: Partial<Progress>) => setProgress({ ...progress, ...patch });
  const [rest, setRest] = useState<number | null>(null), [ended, setEnded] = useState(false);
  const [hurt, setHurt] = useState(false), [noFigure, setNoFigure] = useState(false), [undo, setUndo] = useState<{ text: string; back: () => void } | null>(null), [felt, setFelt] = useState<Finished['felt']>(null), [which, setWhich] = useState<Finished['hurt']>(null);
  useEffect(() => { preloadFigure(firstWorkout(a).flatMap((r) => (r.move.figure ? [r.move.figure] : []))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (rest === null) return undefined; const t = setInterval(() => setRest((x) => (x === null ? null : x + 1)), 1000); return () => clearInterval(t); }, [rest === null]);
  const row = rows[Math.min(at, rows.length - 1)], every = firstWorkout(a), count0 = (r: PlanRow) => Math.min(r.sets.length, done[r.slot] ?? 0), logged = every.reduce((n, r) => n + count0(r), 0), total = every.reduce((n, r) => n + (rows.includes(r) || rows.some((x) => x.slot === r.slot) ? r.sets.length : count0(r)), 0);

  if (!row && !skipped.length) return <View style={s.empty}><Words as="display" color={c.deepInk}>No movement is ready yet. Your plan shows why.</Words><Forward label="Back to the plan" icon={null} onPress={onLeave} /></View>;
  const next1 = upcoming(a, new Date(), 1)[0], tried = [...progress.sore, ...every.filter((r) => done[r.slot] || skipped.includes(r.slot)).map((r) => ({ slot: r.slot, name: r.move.name }))].filter((x, i, all) => all.findIndex((y) => y.name === x.name) === i);
  const back = undo ? <Quiet label={undo.text} icon="undo-2" color={c.deepInk} onPress={() => { undo.back(); setUndo(null); }} style={s.undo} testID="written-first-undo" /> : null;
  if (!logged && !row) {
    return (
      <View style={s.empty}>
        <Sentence id="first-end" as="title" color={c.deepInk} header segs={[{ t: 'You left every movement out today. That is fine.' }]} testID="written-ended" />
        <Words as="note" color={c.deepSoft}>Nothing is written down, and your plan stays as it is. If something hurt and it is new, severe or getting worse, have it checked first.</Words>
        {back}
        <Forward label="Back to the plan" icon={null} onPress={() => { setProgress(NOT_STARTED); onLeave(); }} testID="written-left" />
      </View>
    );
  }
  if (!row || ended || (total > 0 && logged >= total)) {
    return (
      <View style={[s.root, { paddingTop: insets.top + sp.s56 }]}>
        <ScrollView style={s.root} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          <Sentence id="first-end" as="title" color={c.deepInk} answerColor={c.deepAnswer} header segs={[{ t: 'That was your first workout,' }, { t: `${sets(logged)}.`, kind: 'answer' }]} testID="written-ended" />
          <View style={s.cues}>{every.filter((r) => done[r.slot]).map((r) => <Sentence key={r.slot} id={`end-${r.slot}`} as="body" color={c.deepInk} segs={[{ t: `${r.move.name}, ${sets(count0(r))}` }]} />)}</View>
          <Words as="note" color={c.deepSoft}>{`You may be sore for a day or two. That is normal.${next1 ? ` Your next workout is on ${DAY_NAME[next1.day]}, ${dateText(next1.date)}.` : ''}`}</Words>
        </ScrollView>
        <View style={[s.foot, s.endFoot, { paddingBottom: insets.bottom + sp.s20 }]}>
          <Words as="heading" color={c.deepInk}>How did it feel?</Words>
          <View accessibilityRole="radiogroup" style={s.sets}>{FELT.map((x) => <Choice key={x.id} label={x.label} on={felt === x.id} onPress={() => setFelt(felt === x.id ? null : x.id)} testID={`written-felt-${x.id}`} />)}</View>
          {felt ? <Sentence id="felt" as="note" color={c.deepSoft} segs={[{ t: { fine: 'Good. Your plan says how to move up once every set feels easy.', hard: 'You can take a repetition or some weight off any set in your plan.', hurt: 'Which one was it? Your plan will help you swap it or leave it out.' }[felt] }]} /> : null}
          {felt === 'hurt' && tried.length ? <View accessibilityRole="radiogroup" style={s.sets}>{tried.map((r) => <Choice key={r.name} label={r.name} on={which?.name === r.name} onPress={() => setWhich(which?.name === r.name ? null : r)} testID={`written-hurt-was-${r.slot}`} />)}</View> : null}
          <Forward label="Add it to your plan" icon={null} onPress={() => onDone({ sets: logged, date: new Date(), felt, hurt: felt === 'hurt' ? which : null })} testID="written-finish" />
          {ended && row ? <Quiet label="Go back to the workout" color={c.deepInk} onPress={() => setEnded(false)} testID="written-resume" /> : back}
        </View>
      </View>
    );
  }

  const count = done[row.slot] ?? 0, all = count >= row.sets.length, shown = !noFigure && row.move.figure && hasFigure(row.move.figure), next = row.sets[count], here = Math.min(at, rows.length - 1);
  const log = (n: number) => { put({ done: { ...done, [row.slot]: n } }); setRest(n > count ? 0 : null); const was = progress; setUndo(n > count && logged + 1 >= total ? { text: 'Take back the last set', back: () => setProgress(was) } : null); };
  const move = (i: number) => { put({ at: i }); setRest(null); setUndo(null); };
  const sore = [...progress.sore, { slot: row.slot, name: row.move.name }];
  const swap = (id: string) => { const was = a, before = progress; put({ sore }); setAnswers({ ...a, swaps: { ...a.swaps, [row.slot]: id }, loads: Object.fromEntries(Object.entries(a.loads).filter(([k]) => !k.startsWith(`${row.slot}:`))) }); setHurt(false); setUndo({ text: 'Undo the swap', back: () => { setAnswers(was); setProgress(before); } }); };
  const leaveOut = () => { const was = progress, name = row.move.name; put({ sore, skipped: [...skipped, row.slot], at: Math.min(here, Math.max(0, rows.length - 2)) }); setHurt(false); setRest(null); setUndo({ text: `Bring back ${lower(name)}`, back: () => setProgress(was) }); };
  const easier = gentler(a, row.slot, row.move).slice(0, 3);
  const top = (text: string) => (
    <View style={s.top}>
      <IconTap icon="arrow-left" label={warming || !warm.length || logged ? 'Back to the plan' : 'Back to the warm-up'} color={c.deepInk} onPress={() => (warming || !warm.length || logged ? onLeave() : put({ warming: true }))} testID="written-back" />
      <Words as="label" color={c.deepSoft} accessibilityLiveRegion="polite">{text}</Words>
      <Quiet label="End" color={c.deepInk} onPress={() => (logged ? setEnded(true) : onLeave())} testID="written-end" />
    </View>
  );

  const restLine = <Sentence id="first-rest" as="note" color={c.deepSoft} answerColor={c.deepAnswer} segs={rest === null ? [{ t: 'Stop when you could still do one or two more.' }] : [{ t: 'Resting,' }, { t: `${clock(rest)}.`, kind: 'answer' }, { t: next ? `Begin set ${count + 1} when you feel ready.` : 'Move on when you feel ready.' }]} />;

  if (warming) {
    return (
      <View style={[s.root, { paddingTop: insets.top + sp.s4 }]}>
        {top(`About ${minutesText(warm.reduce((n, x) => n + x.minutes, 0))}`)}
        <ScrollView style={s.root} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          <Sentence id="warm" as="title" color={c.deepInk} header segs={[{ t: 'Warm up first' }]} style={large ? undefined : s.name} />
          <View>
            {warm.map((x) => {
              const on = ticked.includes(x.id);
              return (
                <Pressable key={x.id} testID={`written-warm-${x.id}`} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={`${x.name}, ${minutesText(x.minutes)}. ${x.how}`} onPress={() => put({ ticked: on ? ticked.filter((k) => k !== x.id) : [...ticked, x.id] })} style={s.step}>
                  <View style={s.grow}><Words as="heading" color={on ? c.deepSoft : c.deepInk} style={large ? undefined : s.stepName}>{x.name}</Words><Words as="note" color={c.deepSoft}>{x.how}</Words></View>
                  <Words as="ui" strong color={on ? c.deepAnswer : c.deepInk}>{on ? 'Done' : `${x.minutes} min`}</Words>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
        <View style={[s.foot, { paddingBottom: insets.bottom + sp.s20 }]}>
          <Words as="note" color={c.deepSoft}>Tap each one as you finish. Move on when you feel warm.</Words>
          <Forward label={`Next: ${row.move.name}`} onPress={() => put({ warming: false })} testID="written-warm-done" />
        </View>
      </View>
    );
  }

  return (
    <View style={[s.root, { paddingTop: insets.top + sp.s4 }]}>
      {top(`Movement ${here + 1} of ${rows.length}  ·  ${logged} of ${total} sets`)}
      <ScrollView style={[s.root, EDGE]} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <View><Sentence id="first" as="title" color={c.deepInk} header segs={[{ t: row.move.name }]} style={large ? undefined : s.name} />{back}</View>
        {shown ? <View style={[s.plate, (compact || large) && s.plateCompact]}><MovementPlate onUnavailable={() => setNoFigure(true)} move={row.move.figure!} mode={calm ? 'still' : 'play'} reduceMotion={calm} background={c.deep} label={`A person doing a ${row.move.name.toLowerCase()}. Drag to turn.`} /></View> : null}
        {large || compact ? restLine : null}
        <View style={s.sets}>
          {row.sets.map((x, i) => {
            const on = i < count;
            return (
              <Pressable key={i} testID={`written-set-${i}`} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={`Set ${i + 1}, ${x.reps} reps, ${x.load}`} onPress={(e) => { rememberTap(e); log(on ? i : i + 1); }}
                style={[s.set, css({ transitionProperty: 'background-color', transitionDuration: `${time.quick}ms` }), { backgroundColor: on ? c.choiceOn : c.choice, borderColor: on ? c.choiceOn : i === count ? c.deepInk : c.deepHair }]}>
                <Words as="small" color={on ? c.choiceOnInk : c.deepSoft}>{on ? `Set ${i + 1} done` : `Set ${i + 1}`}</Words><Words as="ui" strong color={on ? c.choiceOnInk : c.deepInk}>{`${x.reps} reps`}</Words><Words as="small" color={on ? c.choiceOnInk : c.deepSoft}>{x.load}</Words>
              </Pressable>
            );
          })}
        </View>
        <View style={s.cues}>{row.move.cues.map((x) => <Words key={x} as="body" color={c.deepInk}>{x}</Words>)}</View>
        {shown ? <View style={s.about}><Words as="small" color={c.deepSoft}>Drag the figure to turn it.</Words><Quiet label="About the figure" color={c.deepSoft} onPress={onFigure} /></View> : <Words as="small" color={c.deepSoft}>We have no moving figure for this one yet, so the points above are the guide.</Words>}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: insets.bottom + sp.s12 }]}>
        {large || compact ? null : restLine}
        {all ? <Forward label={here + 1 < rows.length ? `Next: ${rows[here + 1].move.name}` : 'See what is left'} onPress={() => move(here + 1 < rows.length ? here + 1 : rows.findIndex((r) => (done[r.slot] ?? 0) < r.sets.length))} testID="written-next" />
          : <Forward label={`Log set ${count + 1}`} icon="check" onPress={() => log(count + 1)} testID="written-log" />}
        <View style={s.steps}>
          {here ? <Quiet label="Previous" color={c.deepInk} onPress={() => move(here - 1)} testID="written-previous" /> : <View style={s.space} />}
          <Quiet label="Something hurts" color={c.deepInk} onPress={() => setHurt(true)} testID="written-hurts" />
          {here + 1 < rows.length ? <Quiet label="Next" color={c.deepInk} onPress={() => move(here + 1)} testID="written-skip-move" /> : <View style={s.space} />}
        </View>
      </View>
      {hurt ? (
        <Sheet title="Stop this movement" onClose={() => setHurt(false)} testID="written-hurt-sheet">
          <Words as="body">{`There is no need to push through pain. ${easier.length ? 'Try an easier one that trains the same thing, or leave it out today.' : 'Leave this one out today.'}`}</Words>
          <View style={s.options}>
            {easier.map((x) => <Pressable key={x.id} accessibilityRole="button" testID={`written-hurt-${x.id}`} onPress={(e) => { rememberTap(e); swap(x.id); }} style={[s.option, { backgroundColor: c.mist }]}><Words as="ui" strong color={c.mistInk}>{x.name}</Words></Pressable>)}
          </View>
          <Forward onPaper icon={null} label="Leave it out today" onPress={leaveOut} testID="written-hurt-skip" />
          <Words as="note" color={c.soft}>If the pain is new, severe or getting worse, have it checked by a clinician before you train it again.</Words>
          <Quiet label="When to get urgent care" icon="octagon-alert" onPress={() => { setHurt(false); onUrgent(); }} style={s.undo} />
        </Sheet>
      ) : null}
    </View>
  );
}

/** The page softens into the buttons below instead of being cut by them. */
const EDGE = css({ maskImage: 'linear-gradient(#000 calc(100% - 28px), transparent)', WebkitMaskImage: 'linear-gradient(#000 calc(100% - 28px), transparent)' });

const s = StyleSheet.create({
  root: { flex: 1 }, grow: { flex: 1 }, empty: { flex: 1, padding: size.margin, justifyContent: 'center', gap: sp.s24 }, top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp.s12 },
  body: { paddingHorizontal: size.margin, paddingTop: sp.s8, paddingBottom: sp.s24, gap: sp.s16 }, name: { fontSize: sp.s32, lineHeight: sp.s40 }, cues: { gap: sp.s4 }, plate: { height: size.stage, marginHorizontal: -size.margin, marginTop: -sp.s8 }, plateCompact: { height: size.stageCompact, marginTop: -sp.s14 },
  step: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, minHeight: size.target, paddingVertical: sp.s12 }, stepName: { fontSize: sp.s20, lineHeight: sp.s28 }, undo: { alignSelf: 'flex-start', paddingHorizontal: sp.s0 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s10 }, set: { flexGrow: 1, flexBasis: sp.s96, borderRadius: size.pill, borderWidth: size.edge, paddingHorizontal: sp.s16, paddingVertical: sp.s8 },
  options: { gap: sp.s8, alignItems: 'flex-start' }, option: { minHeight: size.target, borderRadius: size.pill, paddingHorizontal: sp.s20, justifyContent: 'center' },
  about: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginVertical: -sp.s8 }, space: { width: size.day * 2 }, foot: { paddingHorizontal: size.margin, gap: sp.s6 }, endFoot: { gap: sp.s12 }, steps: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
});
