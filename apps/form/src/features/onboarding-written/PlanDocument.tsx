// The finished plan, read as one document. The person's own words stay green: a tap opens the same question over the page,
// the line changes where it stands, and Undo waits beside it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { AREAS, COUNT_WORD, lower, GOAL_LIFE, MOVING_UP, reasons, sentence, stopFor, STOPS, UNKNOWN, type Seg } from './copy';
import { MovementPlate, preloadFigure } from './figure/MovementPlate';
import { hasFigure } from './figure/movements';
import { css, useReading, Words } from './look';
import { answered, choicesFor, dateText, DAY_NAME, doseText, firstWorkout, heldCount, needsClinician, QUESTIONS, warmUp, areasWaiting, changeOpen, healthWaits, restoreMove, minutesText, movedText, sessionMinutes, type Area, type SlotId, loadStart, loadStep, setsPerMove, upcoming, warmUpMinutes, weighted, type Answers, type PlanRow, type Question, type Reminder } from './model';
import type { Finished } from './FirstWorkout';
import { Choice, Forward, IconTap, Line, Quiet, Sheet, SourceLink } from './parts';
import { rememberTap, Sentence } from './Sentence';
import { SOURCES, type SourceId } from './sources';
import { dim, size, sp } from './tokens';
import type { Undo } from './WrittenOnboarding';

type RowUndo = Readonly<{ slot: SlotId; kind: 'swap' | 'sets' | 'out'; was: Answers }>;
const FELT: Record<NonNullable<Finished['felt']> | 'none', string> = { fine: 'It felt fine.', hard: 'It felt hard.', hurt: '', none: '' };
type Props = { a: Answers; setAnswers: (next: Answers) => void; undo: Undo; onUndo: () => void; editing: Question | null; onEdit: (q: Question) => void; onSource: (id: SourceId) => void; onUrgent: () => void; onStart: () => void; /** Sets already logged in a workout that is still open. */ going?: number; onFigure: () => void; onSave: () => void; onBack: () => void; /** Written once the first workout is done. */ done?: Finished | null };

export function PlanDocument({ a, setAnswers, undo, onUndo, editing, onEdit, onSource, onUrgent, onStart, going = 0, onFigure, onSave, onBack, done }: Props) {
  const { c, face, large } = useReading(), insets = useSafeAreaInsets(), scroll = useRef<ScrollView | null>(null), spots = useRef<Partial<Record<Question, View | null>>>({});
  const rows = useMemo(() => firstWorkout(a), [a]), next = useMemo(() => upcoming(a, new Date()), [a]), [confirm, setConfirm] = useState(false), [open, setOpen] = useState<string | null>(null), [naming, setNaming] = useState(false), [rowUndo, setRowUndo] = useState<RowUndo | null>(null), [stop, setStop] = useState(0), [allSources, setAllSources] = useState(false);
  const minutes = sessionMinutes(a), held = heldCount(rows), left = rows.filter((r) => !r.held && !r.out), allHeld = !left.length, wait = needsClinician(a), first = healthWaits(a), ask = changeOpen(a), cautions = [a.health === 'private' ? PRIVATE : '', a.areasPrivate ? PAIN : ''].filter(Boolean).join(' '), warm = warmUp(a), [checking, setChecking] = useState(false);
  const goal = left.length === rows.length ? 'Start the first workout' : left.length === 1 ? 'Start with the one that isn’t on hold' : 'Start with the ones not on hold';
  /** The first of several small changes to a movement is the one Undo goes back to. */
  const adjust = (slot: SlotId, patch: Partial<Answers>) => { setRowUndo((u) => (u?.slot === slot && u.kind === 'sets' ? u : { slot, kind: 'sets', was: a })); setAnswers({ ...a, ...patch }); };

  // The figure is fetched while the plan is read, so it is there when a movement is opened.
  useEffect(() => { preloadFigure(firstWorkout(a).flatMap((r) => (r.move.figure ? [r.move.figure] : []))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The line being changed stays in sight above the answers.
  useEffect(() => {
    if (!editing || Platform.OS !== 'web') return undefined;
    const el = spots.current[editing] as unknown as HTMLElement | null, t = setTimeout(() => el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 30);
    return () => clearTimeout(t);
  }, [editing, a.look]);

  const moved = undo ? movedText(undo.was, a) : null;
  const line = (q: Question) => (answered(q, a) || editing === q || (q === 'change' && ask) || undo?.q === q || (q === 'health' && a.health === 'private') ? (
    <View key={q} ref={(v) => { spots.current[q] = v; }}>
      <Line id={q} segs={sentence(q, a)} as="body" onPress={() => onEdit(q)} />
      {undo?.q === q && moved ? <Sentence id="moved" as="note" color={c.soft} segs={[{ t: moved }]} testID="written-moved" /> : null}
      {undo?.q === q ? <Quiet label="Undo this change" icon="undo-2" onPress={onUndo} testID="written-undo" style={s.inlineAction} /> : null}
    </View>
  ) : null);
  const used: SourceId[] = [...new Set<SourceId>(['who', 'reserve', 'review', 'spread', 'habit', 'enjoy', ...QUESTIONS.flatMap((q) => (answered(q, a) ? reasons(q, a).flatMap((x) => (x.source ? [x.source] : [])) : []))])];

  return (
    <View style={s.root}>
      <ScrollView ref={scroll} testID="written-plan" style={s.root} contentContainerStyle={[s.page, { paddingTop: insets.top + sp.s4, paddingBottom: editing ? sp.s56 : sp.s64 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={s.top}><IconTap icon="arrow-left" label="Back" onPress={onBack} testID="written-back" /><Words as="label" color={c.soft}>{dateText(new Date())}</Words></View>
        <View style={s.block}>
          {naming ? (
            <View style={s.nameRow}>
              <TextInput autoFocus value={a.name} maxLength={40} onChangeText={(name) => setAnswers({ ...a, name })} onSubmitEditing={() => setNaming(false)} onBlur={() => setNaming(false)} placeholder="First name" placeholderTextColor={c.soft} accessibilityLabel="Your first name" testID="written-name"
                style={[s.input, { color: c.ink, borderColor: c.answer, fontFamily: face.display }, css({ outlineStyle: 'none' })]} returnKeyType="done" />
              <Quiet label="Done" icon="check" onPress={() => setNaming(false)} />
            </View>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={`Written for ${a.name.trim() || 'you'}. Tap to put your name on it`} onPress={() => setNaming(true)} testID="written-title">
              <Sentence id="title" segs={[{ t: 'Written for' }, { t: `${a.name.trim() || 'you'}.`, kind: 'answer' }]} as="title" header />
            </Pressable>
          )}
          <View>{line('want')}{line('week')}</View>
          {done && next[0] ? <Sentence id="next" as="body" segs={[{ t: 'Your next workout is on' }, { t: `${DAY_NAME[next[0].day]}, ${dateText(next[0].date)}.`, kind: 'answer' }]} testID="written-next-day" /> : null}
        </View>

        {needsClinician(a) ? (
          <View style={[s.care, { backgroundColor: c.care }]} testID="written-care">
            <Words as="body" strong color={c.careInk}>{first ? 'Speak with a clinician before the first workout.' : `Have your ${areaList(areasWaiting(a))} checked before you train ${isOne(areasWaiting(a)) ? 'it' : 'them'}.`}</Words>
            <Words as="note" color={c.careInk}>{held ? `${held === rows.length ? 'Every movement is' : held === 1 ? 'One movement is' : `${COUNT_WORD[held].replace(/^./, (x) => x.toUpperCase())} movements are`} ${first ? `also on hold until your ${areaList(areasWaiting(a))} ${isOne(areasWaiting(a)) ? 'has' : 'have'} been checked` : 'on hold until then'}. ` : ''}Your plan is written and will wait.</Words>
            <Quiet label="When to get urgent care" icon="octagon-alert" color={c.careInk} onPress={onUrgent} style={s.inlineAction} />
            <Quiet label="I’ve been checked" icon="check" color={c.careInk} onPress={() => setChecking(true)} style={s.inlineAction} testID="written-checked" />
          </View>
        ) : null}
        {cautions ? <Words as="note" color={c.soft} style={s.aside}>{cautions}</Words> : null}

        <View style={s.block}>
          <View>
            <Words as="heading" header>Your first workout</Words>
            {done ? <Sentence id="done" as="body" segs={[{ t: 'You did it on' }, { t: `${dateText(done.date)}, ${done.sets} ${done.sets === 1 ? 'set' : 'sets'}.`, kind: 'answer' }, { t: FELT[done.felt ?? 'none'] }]} testID="written-done" /> : null}
            {done?.felt === 'hurt' ? <><Words as="note" color={c.soft}>{`${!done.hurt ? 'Something hurt. Open the movement below to swap it or leave it out.' : `The ${lower(done.hurt.name)} hurt. ${rows.some((r) => !r.out && r.move.name === done.hurt?.name) ? 'Open it below to swap it or leave it out.' : 'It is no longer in your plan.'}`} If the pain is new, severe or getting worse, have it checked before you train it again.`}</Words><Quiet label="When to get urgent care" icon="octagon-alert" onPress={onUrgent} style={s.inlineAction} /></> : null}
            {done ? null : <Words as="note" color={c.soft}>{allHeld ? (held ? 'It waits until you’ve been checked.' : 'Every movement is left out. Put one back to begin.') : `About ${minutes} minutes${next[0] ? `. ${DAY_NAME[next[0].day]}, ${dateText(next[0].date)}` : ''}.`}</Words>}
          </View>
          <View>
            {warm.length ? (
              <View>
                <Pressable testID="written-row-warm" accessibilityRole="button" aria-expanded={open === 'warm'} onPress={() => setOpen(open === 'warm' ? null : 'warm')} style={({ pressed }) => [s.row, pressed && s.pressed]}>
                  <View style={s.grow}><Words as="heading" style={large ? undefined : s.rowName}>Warm-up</Words><Sentence id="dose-warm" segs={[{ t: `${minutesText(warmUpMinutes(a))}, no weights` }]} as="note" color={c.soft} /></View>
                  <Icon name={open === 'warm' ? 'chevron-up' : 'chevron-down'} size="nav" color={c.answer} />
                </Pressable>
                {open === 'warm' ? <View style={s.detail}>{warm.map((x) => <View key={x.id}><Words as="body" strong>{`${x.name}, ${x.minutes} min`}</Words><Words as="note" color={c.soft}>{x.how}</Words></View>)}</View> : null}
              </View>
            ) : null}
            {rows.map((row) => (
              <Row key={row.slot} row={row} a={a} open={open === row.slot} onOpen={() => setOpen(open === row.slot ? null : row.slot)}
                onReps={(i, reps) => adjust(row.slot, { reps: { ...a.reps, [`${row.slot}:${i}`]: reps } })} onLoad={(i, load) => adjust(row.slot, { loads: { ...a.loads, [`${row.slot}:${i}`]: load } })}
                onSwap={(id) => { setRowUndo({ slot: row.slot, kind: 'swap', was: a }); setAnswers({ ...a, swaps: { ...a.swaps, [row.slot]: id }, loads: Object.fromEntries(Object.entries(a.loads).filter(([k]) => !k.startsWith(`${row.slot}:`))) }); }}
                undo={rowUndo?.slot === row.slot && rowUndo.was.unit === a.unit ? rowUndo.kind : undefined} onOut={() => { setRowUndo({ slot: row.slot, kind: 'out', was: a }); setAnswers({ ...a, out: row.out ? a.out.filter((x) => x !== row.slot) : [...a.out, row.slot] }); }}
                onFigure={onFigure} hurt={done?.hurt?.name === row.move.name} onUndo={() => { if (rowUndo) setAnswers(restoreMove(rowUndo.slot, a, rowUndo.was)); setRowUndo(null); }} />
            ))}
          </View>
          <View style={s.tight}>
            <Words as="body">Each set ends while you could still do one or two more. In a small trial, muscle grew about as much that way.</Words>
            <SourceLink id="reserve" onOpen={onSource} />
          </View>
          <View style={s.tight} testID="written-moving-up">
            <Words as="label" strong color={c.soft}>How it moves up</Words>
            <Words as="body">{MOVING_UP}</Words>
          </View>
          {next.length > 1 ? <Words as="note" color={c.soft}>{`${done ? 'Next' : 'After that'}: ${(done ? next : next.slice(1)).map((x) => `${DAY_NAME[x.day]}, ${dateText(x.date)}`).join(', then ')}.`}</Words> : null}
        </View>

        <View style={s.block}>
          <Words as="heading" header>What it takes into account</Words>
          <Words as="label" color={c.soft}>Tap the green words to change them.</Words>
          {(['start', 'place', 'careful', 'change', 'health', 'body', 'look'] as const).map(line)}
        </View>

        <View style={s.block}>
          <Words as="heading" header>What to expect</Words>
          <View accessibilityRole="tablist" style={s.stops}>
            {STOPS.map((x, i) => (
              <Pressable key={x.id} testID={`written-plan-stop-${i}`} accessibilityRole="tab" aria-selected={i === stop} onPress={() => setStop(i)} style={[s.stop, { backgroundColor: i === stop ? c.answer : c.mist }]}>
                <Words as="label" strong color={i === stop ? c.paper : c.mistInk}>{x.tab}</Words>
              </Pressable>
            ))}
          </View>
          <Sentence id="plan-expect" segs={stopFor(stop, a).lead} as="heading" />
          <Sentence id="plan-expect-body" segs={[{ t: stopFor(stop, a).text }]} as="body" />
          <Words as="note" color={c.soft}>{stop === 2 ? GOAL_LIFE[a.goals[0] ?? 'everyday'] : STOPS[stop].life(a)}</Words>
          <View><SourceLink id={STOPS[stop].source} onOpen={onSource} /><Words as="small" color={c.soft}>From studies, not a promise from form. People differ a lot.</Words></View>
        </View>

        <View style={s.block}>
          <Words as="heading" header>Where it comes from</Words>
          <Words as="body">Much of this plan is built from published research. Where a rule is our own, it says so. Open any study to see what it found, what we did with it and where it stops.</Words>
          <View>
            {(allSources ? used : used.slice(0, 4)).map((id) => (
              <Pressable key={id} testID={`written-list-${id}`} accessibilityRole="button" accessibilityLabel={`Open ${SOURCES[id].short}`} onPress={() => onSource(id)} style={({ pressed }) => [s.sourceRow, pressed && s.pressed]}>
                <View style={s.grow}><Words as="ui" strong>{SOURCES[id].short}</Words><Words as="small" color={c.soft}>{SOURCES[id].kind}</Words></View>
                <Icon name="chevron-right" size="inline" color={c.answer} />
              </Pressable>
            ))}
            {used.length > 4 ? <Quiet label={allSources ? 'Show fewer' : `Show all ${used.length}`} icon={allSources ? 'chevron-up' : 'chevron-down'} onPress={() => setAllSources(!allSources)} style={s.inlineAction} testID="written-all-sources" /> : null}
          </View>
        </View>

        <View style={s.block}>
          <Words as="heading" header>What form doesn’t know</Words>
          {UNKNOWN.map((x) => <Words key={x} as="body">{x}</Words>)}
        </View>

        <View style={s.block}>
          <Words as="heading" header>A reminder, if it helps</Words>
          <Words as="note" color={c.soft}>One on each training day. Your phone asks your permission first.</Words>
          <Reminders a={a} setAnswers={setAnswers} />
        </View>
      </ScrollView>

      {editing ? null : (
        <View style={[s.foot, { backgroundColor: c.deep, paddingBottom: insets.bottom + sp.s12 }]}>
          {ask ? <Forward label="Answer one question first" onPress={() => onEdit('change')} testID="written-ask-change" />
            : allHeld ? <Forward label="Save it for later" icon={null} onPress={onSave} testID="written-save" />
            : done ? <><Forward label="Save my plan" icon={null} onPress={onSave} testID="written-save" /><Quiet label="Do this workout again" color={c.deepInk} onPress={() => setConfirm(true)} testID="written-look-over" /></>
              : going ? <><Forward label="Go on with your workout" onPress={() => (first ? setConfirm(true) : onStart())} testID="written-go-on" /><Quiet label="Save it for later" color={c.deepInk} onPress={onSave} testID="written-save" /></>
              : <><Forward label={held ? goal : 'Start the first workout'} onPress={() => setConfirm(true)} testID="written-look-over" /><Quiet label="Save it for later" color={c.deepInk} onPress={onSave} testID="written-save" /></>}
        </View>
      )}
      {confirm ? (
        <Sheet title={done ? 'Start this workout again?' : 'Start your first workout?'} onClose={() => setConfirm(false)} testID="written-confirm"
          footer={first ? <><Forward onPaper label="Not yet" icon={null} onPress={() => setConfirm(false)} testID="written-start-not-now" /><Quiet label="I’ve been checked" onPress={() => { setConfirm(false); setChecking(true); }} testID="written-confirm-checked" /></>
            : <><Forward onPaper label="Start workout" onPress={() => { setConfirm(false); onStart(); }} testID="written-start" /><Quiet label="Not now" onPress={() => setConfirm(false)} testID="written-start-not-now" /></>}>
          {first ? <View style={[s.care, s.careIn, { backgroundColor: c.care }]}><Words as="note" strong color={c.careInk}>Please speak with a clinician before you begin.</Words></View> : null}
          {cautions ? <Words as="note" color={c.soft}>{cautions}</Words> : null}
          <Words as="note" color={c.soft}>{`About ${minutes} minutes, ${setsPerMove(a)} sets of each.`}</Words>
          <View style={s.tight}>
            {warm.length ? <Words as="body">{`Warm-up, ${minutesText(warmUpMinutes(a))}`}</Words> : null}
            {rows.map((r) => <Words key={r.slot} as="body" color={r.held || r.out ? c.soft : c.ink}>{r.held ? `${r.move.name}, on hold` : r.out ? `${r.move.name}, left out` : r.move.name}</Words>)}
          </View>
        </Sheet>
      ) : null}
      {checking ? <Checked a={a} setAnswers={setAnswers} onClose={() => setChecking(false)} /> : null}
    </View>
  );
}

const PAIN = 'If something is new, severe or getting worse, have it checked before you train it.';
const isOne = (list: readonly Area[]) => list.length === 1 && ['neck', 'back', 'balance'].includes(list[0]);
const PRIVATE = 'If you have a heart, metabolic or kidney condition, or symptoms with effort, speak with a clinician first.';
const areaList = (list: readonly Area[]) => AREAS.filter((x) => list.includes(x.id)).map((x) => x.text).join(', ').replace(/, ([^,]+)$/, ' and $1');

/** What a clinician has looked at. Only what is ticked here comes off hold, and each tick can be taken back. */
function Checked({ a, setAnswers, onClose }: { a: Answers; setAnswers: (next: Answers) => void; onClose: () => void }) {
  const { c } = useReading(), areas = a.change === 'yes' || a.change === 'unsure' ? AREAS.filter((x) => a.areas.includes(x.id)) : [], health = a.health === 'known' || a.health === 'symptoms';
  const rows = firstWorkout(a), held = heldCount(rows), flip = (id: Area | 'health') => setAnswers({ ...a, cleared: a.cleared.includes(id) ? a.cleared.filter((x) => x !== id) : [...a.cleared, id] });
  const items: { id: Area | 'health'; label: string }[] = [...(health ? [{ id: 'health' as const, label: a.health === 'symptoms' ? 'My symptoms with effort' : 'My heart, metabolic or kidney condition' }] : []), ...areas.map((x) => ({ id: x.id, label: x.label }))];
  return (
    <Sheet title="What did a clinician check?" onClose={onClose} testID="written-checked-sheet" footer={<Forward onPaper label="Done" icon="check" onPress={onClose} testID="written-checked-done" />}>
      <Words as="body">Tick only what they said you can train with.</Words>
      <View style={s.checks}>{items.map((x) => { const on = a.cleared.includes(x.id); return <Pressable key={x.id} testID={`written-cleared-${x.id}`} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={x.label} onPress={() => flip(x.id)} style={[s.check, { backgroundColor: on ? c.answer : c.mist }]}><Words as="ui" strong color={on ? c.paper : c.mistInk} style={s.grow}>{x.label}</Words>{on ? <Icon name="check" size="inline" color={c.paper} /> : null}</Pressable>; })}</View>
      <Sentence id="checked" as="note" color={c.soft} segs={[{ t: held ? `${held === 1 ? 'One movement stays' : `${COUNT_WORD[held].replace(/^./, (x) => x.toUpperCase())} movements stay`} on hold.` : healthWaits(a) ? 'The first workout still waits for your health answer.' : 'Nothing is on hold now.' }]} testID="written-checked-result" />
    </Sheet>
  );
}

/** Brings an opened movement to the top, so its figure and points are on screen together. */
function show(view: View | null): void {
  const el = view as unknown as HTMLElement | null; if (Platform.OS === 'web') setTimeout(() => el?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }), 30);
}

function Row({ row, a, open, onOpen, onSwap, onReps, onLoad, onOut, onFigure, hurt, undo, onUndo }: { row: PlanRow; a: Answers; open: boolean; onOpen: () => void; onReps: (set: number, reps: number) => void; onLoad: (set: number, load: number) => void; onSwap: (id: string) => void; onOut: () => void; onFigure: () => void; hurt?: boolean; undo?: RowUndo['kind']; onUndo: () => void }) {
  const { c, calm, large } = useReading(), { move, sets } = row, choices = choicesFor(a, row.slot), [noFigure, setNoFigure] = useState(false), shown = !noFigure && move.figure && hasFigure(move.figure), [swapping, setSwapping] = useState(false), [at, setAt] = useState<number | null>(null);
  const dose: Seg[] = [{ t: row.held ? 'On hold until you’ve been checked' : row.out ? 'Left out' : `${doseText(sets)}${hurt ? '. This one hurt' : ''}` }];
  const self = useRef<View | null>(null);
  return (
    <View ref={self} testID={`written-row-${row.slot}`} style={css({ scrollMarginTop: size.scrollGap })}>
      <Pressable accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${move.name}. ${dose[0].t}`} onPress={() => { onOpen(); if (!open) show(self.current); }} style={({ pressed }) => [s.row, pressed && s.pressed]}>
        <View style={s.grow}><Sentence id={`row-${row.slot}`} segs={[{ t: move.name }]} as="heading" color={row.held || row.out ? c.soft : c.ink} style={large ? undefined : s.rowName} /><Sentence id={`dose-${row.slot}`} segs={dose} as="note" color={row.held || hurt ? c.careInk : c.soft} /></View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="nav" color={c.answer} />
      </Pressable>
      {undo === 'swap' || undo === 'out' ? <Quiet label={undo === 'swap' ? 'Undo the swap' : 'Undo'} icon="undo-2" onPress={onUndo} style={s.inlineAction} testID="written-swap-undo" /> : null}
      {open ? (
        <View style={s.detail}>
          {shown ? <View style={s.plate}><MovementPlate onUnavailable={() => setNoFigure(true)} move={move.figure!} mode={calm ? 'still' : 'play'} reduceMotion={calm} background={c.paper} label={`A person doing a ${move.name.toLowerCase()}. Drag to turn.`} /></View> : null}
          {shown ? <View style={s.turn}><Words as="small" color={c.soft}>Drag to turn</Words><Quiet label="About the figure" color={c.soft} onPress={onFigure} /></View> : null}
          <View style={s.tight}>{move.cues.map((x) => <Words key={x} as="body">{x}</Words>)}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>
            {sets.map((x, i) => <Pressable key={i} testID={`written-set-edit-${i}`} accessibilityRole="button" aria-expanded={at === i} accessibilityLabel={`Set ${i + 1}, ${x.reps} reps, ${x.load}. Change it`} onPress={() => setAt(at === i ? null : i)} style={[s.set, { backgroundColor: c.mist, borderColor: at === i ? c.answer : c.mist }]}><Words as="small" color={c.mistInk}>{`Set ${i + 1}`}</Words><Words as="ui" strong color={c.mistInk}>{`${x.reps} reps`}</Words><Words as="small" color={c.mistInk}>{x.load}</Words></Pressable>)}
          </ScrollView>
          {at !== null && sets[at] ? (
            <View>
              <Adjust label={`Repetitions in set ${at + 1}`} value={`${sets[at].reps}`} onLess={() => onReps(at, Math.max(1, sets[at].reps - 1))} onMore={() => onReps(at, Math.min(30, sets[at].reps + 1))} testID="written-reps" />
              {weighted(move) ? <Adjust label={`Weight in set ${at + 1}`} value={sets[at].weight === null ? 'Not set' : `${sets[at].weight} ${a.unit}`} onLess={() => onLoad(at, Math.max(loadStep(a, move), (sets[at].weight ?? loadStart(a, move) + loadStep(a, move)) - loadStep(a, move)))} onMore={() => onLoad(at, sets[at].weight === null ? loadStart(a, move) : Math.min(500, sets[at].weight! + loadStep(a, move)))} testID="written-load" /> : null}
              {undo === 'sets' ? <Quiet label="Undo these changes" icon="undo-2" onPress={onUndo} style={s.inlineAction} testID="written-sets-undo" /> : null}
            </View>
          ) : <Words as="small" color={c.soft}>{weighted(move) ? 'Tap a set to change its repetitions or weight.' : 'Tap a set to change its repetitions.'}</Words>}
          <View><Words as="label" strong color={c.soft}>Why it is here</Words><Words as="body">{row.why}</Words></View>
          {choices.length > 1 ? (swapping ? (
            <View style={s.swap}>
              <Words as="label" color={c.soft}>Swap it for one that trains the same thing</Words>
              <View style={s.stops}>{choices.filter((x) => x.id !== move.id).map((x) => <Pressable key={x.id} accessibilityRole="button" testID={`written-swap-${x.id}`} onPress={(e) => { rememberTap(e); setSwapping(false); onSwap(x.id); show(self.current); }} style={[s.stop, { backgroundColor: c.mist }]}><Words as="label" strong color={c.mistInk}>{x.name}</Words></Pressable>)}</View>
            </View>
          ) : <Quiet label="Swap this movement" icon="repeat" onPress={() => setSwapping(true)} style={s.inlineAction} testID={`written-swap-open-${row.slot}`} />) : null}
          <Quiet label={row.out ? 'Put it back' : 'Leave it out'} icon={row.out ? 'plus' : 'minus'} onPress={() => { onOut(); show(self.current); }} style={[s.inlineAction, s.outAction]} testID={`written-out-${row.slot}`} />
        </View>
      ) : null}
    </View>
  );
}

function Adjust({ label, value, onLess, onMore, testID }: { label: string; value: string; onLess: () => void; onMore: () => void; testID: string }) {
  const { c } = useReading();
  return (
    <View style={s.adjust}>
      <Words as="label" color={c.soft} style={s.grow}>{label}</Words>
      <IconTap icon="minus" label={`${label}, less`} color={c.answer} onPress={onLess} testID={`${testID}-less`} />
      <Words as="heading" accessibilityLiveRegion="polite" style={s.amount} testID={`${testID}-value`}>{value}</Words>
      <IconTap icon="plus" label={`${label}, more`} color={c.answer} onPress={onMore} testID={`${testID}-more`} />
    </View>
  );
}

function Reminders({ a, setAnswers }: { a: Answers; setAnswers: (next: Answers) => void }) {
  const { c } = useReading(), items: { id: Reminder; label: string }[] = [{ id: 'none', label: 'None' }, { id: 'morning', label: 'Morning, 7:30' }, { id: 'evening', label: 'Evening, 5:30' }];
  return <View accessibilityRole="radiogroup" style={s.stops}>{items.map((x) => { const on = a.reminder === x.id; return <Pressable key={x.id} testID={`written-reminder-${x.id}`} accessibilityRole="radio" aria-checked={on} onPress={() => setAnswers({ ...a, reminder: x.id })} style={[s.stop, { backgroundColor: on ? c.answer : c.mist }]}><Words as="label" strong color={on ? c.paper : c.mistInk}>{x.label}</Words></Pressable>; })}</View>;
}

const s = StyleSheet.create({
  root: { flex: 1 }, grow: { flex: 1 }, pressed: { opacity: dim.pressed }, center: { textAlign: 'center' }, tight: { gap: sp.s4 }, swap: { gap: sp.s12 },
  page: { gap: sp.s40, maxWidth: size.maxText, width: '100%', alignSelf: 'center' }, top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: sp.s12, paddingRight: size.margin, marginBottom: -sp.s32 },
  block: { paddingHorizontal: size.margin, gap: sp.s12 }, nameRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s8 }, input: { flex: 1, minWidth: 0, minHeight: size.button, fontSize: sp.s28, borderRadius: size.soft, borderWidth: size.edge, paddingHorizontal: sp.s16 },
  care: { marginHorizontal: sp.s16, borderRadius: size.sheet, paddingHorizontal: sp.s20, paddingVertical: sp.s16, gap: sp.s4 }, careIn: { marginHorizontal: 0 },
  row: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingVertical: sp.s10 }, rowName: { fontSize: sp.s20, lineHeight: sp.s28 },
  detail: { gap: sp.s16, paddingBottom: sp.s24 }, plate: { height: size.plate, marginHorizontal: -size.margin }, turn: { marginTop: -sp.s16, marginBottom: -sp.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, checks: { gap: sp.s8 }, check: { minHeight: size.target, borderRadius: size.pill, paddingHorizontal: sp.s20, paddingVertical: sp.s8, flexDirection: 'row', alignItems: 'center', gap: sp.s8 }, aside: { paddingHorizontal: size.margin }, sets: { gap: sp.s8 }, amount: { minWidth: sp.s64, textAlign: 'center' }, adjust: { flexDirection: 'row', alignItems: 'center', gap: sp.s4 }, set: { borderRadius: size.soft, borderWidth: size.edge, paddingHorizontal: sp.s16, paddingVertical: sp.s10, minWidth: sp.s96 },
  stops: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 }, stop: { minHeight: size.target, borderRadius: size.pill, paddingHorizontal: sp.s16, justifyContent: 'center' },
  sourceRow: { minHeight: size.button, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingVertical: sp.s8 }, outAction: { marginTop: -sp.s16 }, inlineAction: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  foot: { borderTopLeftRadius: size.sheet, borderTopRightRadius: size.sheet, paddingHorizontal: size.trayMargin, paddingTop: sp.s16, gap: sp.s2 },
});
