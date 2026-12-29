// The plan, and the only way into the first workout: a page that names it, lists it and waits to be confirmed.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { careNames, countOf, doseText, goalLine, holdFirst, lightText, loadText, midName, planMoves, planRules, spokenDays, upcoming, type Changing, type Edits, type Move, type Part, type SetPlan } from './model';
import { Notice, StopSigns, type StepProps } from './questions';
import { R, S, SIZE } from './tokens';
import { Button, Chip, Heading, Icon, Open, Settle, SourceLink, Tabs, Txt, UndoLine, useLook } from './ui';

type View3 = 'moves' | 'rules' | 'ahead';
export type PlanProps = StepProps & { view?: View3 };
type Place3 = 'sets' | 'swap';
type Change = { part: Part; at: Place3; text: string; before: Edits };

export function PlanStep({ a, edits, setEdits, onAnswers, view: first = 'moves' }: PlanProps) {
  const { palette: c } = useLook(), [view, setView] = useState<View3>(first), [open, setOpen] = useState<Part | null>(null), [change, setChange] = useState<Change | null>(null), moves = planMoves(a, edits), next = upcoming(a, new Date());
  const edit = (part: Part, at: Place3, text: string, patch: Edits[Part]) => { setChange((c) => ({ part, at, text, before: c && c.part === part && c.text === text ? c.before : edits })); setEdits({ ...edits, [part]: { ...edits[part], ...patch } }); };
  const restore = (part: Part) => { const { [part]: _, ...rest } = edits; setChange({ part, at: 'swap', text: 'Back to our suggestion.', before: edits }); setEdits(rest); };
  const undo = () => { if (change) setEdits(change.before); setChange(null); };
  return (
    <>
      <Heading title="Your plan, with its reasons" lead={goalLine(a)} />
      <Pressable testID="sources-plan-answers" accessibilityRole="button" accessibilityLabel={`${spokenDays(a.days)}, ${a.minutes} minutes. Change your answers`} onPress={onAnswers} style={s.facts}>
        <Txt role="metaStrong" style={s.factsText}>{`${spokenDays(a.days)} · ${a.minutes} minutes · ${countOf(moves.length, 'movement')}`}</Txt><Icon name="pencil" size="inline" color={c.mark} />
      </Pressable>
      <Tabs label="Part of the plan" testID="sources-plan" value={view} options={[{ id: 'moves', title: 'Movements' }, { id: 'rules', title: 'Reasons' }, { id: 'ahead', title: 'Next up' }]} onChange={setView} />
      {view === 'moves' ? <View><View style={s.warm}><Txt role="heading">Warm up</Txt><Txt role="meta" tone="soft">About five minutes. Walk around the room, then try your first movement a few times with no weight.</Txt></View>{moves.map((m) => <MoveRow key={m.part} move={m} open={open === m.part} onToggle={() => setOpen((x) => (x === m.part ? null : m.part))} change={change?.part === m.part ? change : null} onUndo={undo} onEdit={(at, text, patch) => edit(m.part, at, text, patch)} onRestore={edits[m.part] ? () => restore(m.part) : null} />)}</View> : null}
      {view === 'rules' ? <View style={s.rules}><Txt tone="soft">A rep is one full movement. A set is a group of reps, followed by a rest.</Txt>{planRules(a).map((rule, i) => (
        <Settle key={rule.id} order={i}><View style={s.ruleHead}><Txt role="figureSmall">{rule.value}</Txt><Txt tone="soft" style={s.ruleTitle}>{rule.title}</Txt></View><Txt>{rule.why}</Txt>{rule.source ? <SourceLink id={rule.source} testID={`sources-rule-${rule.id}`} /> : <View style={s.own}><Txt role="metaStrong" tone="soft">Our judgment, no study</Txt></View>}</Settle>
      ))}</View> : null}
      {view === 'ahead' ? (
        <View style={s.ahead}>
          {next.map((n, i) => <Settle key={n.label} order={i} style={s.session}><Txt role="heading">{n.label}</Txt><Txt tone="soft">{`Full body · about ${a.minutes} minutes · ${i === 0 ? 'learn the movements' : i === 1 ? 'the same, a little steadier' : 'add a rep where it felt easy'}`}</Txt></Settle>)}
          {a.snacks ? <View><Txt role="strong">On other days: five minutes, if you like</Txt><SourceLink id="snacks" /></View> : null}
          {a.days.length < 7 ? <View><Txt role="strong">On the days between</Txt><Txt>A walk, brisk if that is comfortable. In adults with symptoms in their leg joints, about an hour of moderate activity a week was linked to keeping mobility over four years.</Txt><SourceLink id="dunlop" /></View> : null}
          <View><Txt role="strong">If a day does not work out</Txt><Txt>Move it. Missing one did not set people back.</Txt><SourceLink id="habit" /></View>
        </View>
      ) : null}
    </>
  );
}

function MoveRow({ move, open, onToggle, change, onUndo, onEdit, onRestore }: { move: Move; open: boolean; onToggle: () => void; change: Change | null; onUndo: () => void; onEdit: (at: Place3, text: string, patch: Edits[Part]) => void; onRestore: (() => void) | null }) {
  const { palette: c } = useLook();
  const setAt = (i: number, patch: Partial<SetPlan>, text: string) => onEdit('sets', text, { sets: move.sets.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
  const undoAt = (at: Place3) => (change?.at === at ? <UndoLine text={change.text} onUndo={onUndo} testID={`sources-undo-${move.part}`} /> : null);
  return (
    <View style={[s.move, open && { backgroundColor: c.raised }]}>
      <Pressable testID={`sources-move-${move.part}`} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${move.name}. ${doseText(move)}`} onPress={onToggle} style={s.moveHead}>
        <View style={s.fill}><Txt role="heading">{move.name}</Txt><Txt role="metaStrong" tone="accent">{doseText(move)}</Txt>{open ? null : <Txt role="meta" tone="soft">{move.life}</Txt>}</View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="standard" color={c.soft} />
      </Pressable>
      {change && !open ? <View style={s.moveChange}>{undoAt(change.at)}</View> : null}
      <Open open={open}>
        <View style={s.moveBody}>
          <View style={s.gap4}><Txt role="metaStrong" tone="soft">Why it is here</Txt><Txt>{move.life} {move.why}</Txt>{move.care ? <Txt>{move.care}</Txt> : null}{move.source ? <SourceLink id={move.source} testID={`sources-why-${move.part}`} /> : <Txt role="metaStrong" tone="soft">Our judgment, no study</Txt>}</View>
          <View style={s.gap4}><Txt role="metaStrong" tone="soft">How to do it</Txt>{move.cues.map((cue, i) => <View key={cue} style={s.cue}><Txt role="strong" tone="accent" style={s.cueNumber}>{i + 1}</Txt><Txt style={s.fill}>{cue}</Txt></View>)}{move.note || move.known ? <Txt role="meta" tone="soft">{[move.note, move.known ? `Often called “${move.known}”.` : null].filter(Boolean).join(' ')}</Txt> : null}</View>
          <View style={s.gap4}>
            <Txt role="metaStrong" tone="soft">Sets</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.setsBleed} contentContainerStyle={[s.sets, s.setsInset]}>
              {move.sets.map((x, i) => (
                <View key={i} style={[s.set, { backgroundColor: c.page }]}>
                  <Txt role="metaStrong" tone="soft">{`Set ${i + 1}`}</Txt>
                  <Stepper label={`reps in set ${i + 1}`} value={`${x.reps}`} unit={move.unit} onLess={() => setAt(i, { reps: Math.max(1, x.reps - 1) }, 'Reps changed.')} onMore={() => setAt(i, { reps: x.reps + 1 }, 'Reps changed.')} testID={`sources-reps-${move.part}-${i}`} />
                  {move.load === 'weight' || move.load === 'machine' ? <Stepper label={`weight in set ${i + 1}`} value={loadText(move, x)} onLess={() => setAt(i, { load: x.load === null || x.load <= 5 ? null : x.load - 5 }, 'Weight changed.')} onMore={() => setAt(i, { load: (x.load ?? 0) + 5 }, 'Weight changed.')} testID={`sources-load-${move.part}-${i}`} /> : <Txt role="meta">{loadText(move, x)}</Txt>}
                </View>
              ))}
            </ScrollView>
            {undoAt('sets')}
            {move.load === 'weight' || move.load === 'machine' ? <Txt role="meta" tone="soft">{lightText(move)}</Txt> : null}
          </View>
          {undoAt('swap')}
          {move.swaps.length ? <View style={s.gap4}><Txt role="metaStrong" tone="soft">Prefer something else?</Txt><View style={s.swaps}>{move.swaps.map((name) => <Chip key={name} title={name} role="radio" raised on={false} onPress={() => onEdit('swap', `Changed to ${midName(name)}.`, { name })} testID={`sources-swap-${move.part}-${name}`} />)}</View><SourceLink id="gjestvang" testID={`sources-enjoy-${move.part}`} /></View> : null}
          {onRestore ? <Button label="Back to our suggestion" kind="plain" onPress={onRestore} testID={`sources-restore-${move.part}`} /> : null}
        </View>
      </Open>
    </View>
  );
}
/** Keeping the plan, or signing in. An account is offered once, last, and never needed for the first workout. */
export function KeepSheet({ mode, day, onKeep, onClose, bottom }: { mode: 'keep' | 'sign-in'; day: string; onKeep: () => void; onClose: () => void; bottom: number }) {
  const { palette: c } = useLook(), [tried, setTried] = useState<string | null>(null), keep = mode === 'keep';
  return (
    <View style={[s.confirm, { backgroundColor: c.page, paddingBottom: bottom + S.s20 }]} role="dialog" aria-modal accessibilityViewIsModal testID="sources-keep-sheet">
      <ScrollView style={s.confirmList} contentContainerStyle={s.sheetBody} showsVerticalScrollIndicator={false}>
      <Txt role="title" accessibilityRole="header">{keep ? `Keep it for ${day}` : 'Welcome back'}</Txt>
      <Txt tone="soft">{keep ? 'Your plan can stay on this phone. An account also keeps it on your other devices.' : 'Sign in, and your plan and history come with you.'}</Txt>
      {tried ? <Notice text={`${tried} would open here. This is a preview, so no account is created.`} /> : null}
      <Button label="Continue with Apple" onPress={() => setTried('Sign in with Apple')} testID="sources-apple" />
      <Button label="Continue with email" kind="soft" onPress={() => setTried('Email sign-in')} testID="sources-email" />
      <Txt role="small" tone="soft" center>By continuing you agree to the Terms and Privacy Policy.</Txt>
      </ScrollView>
      <Button label={keep ? 'Keep it on this phone' : 'Not now'} kind="plain" onPress={keep ? onKeep : onClose} testID="sources-keep-local" />
    </View>
  );
}

function Stepper({ label, value, unit, onLess, onMore, testID }: { label: string; value: string; unit?: string; onLess: () => void; onMore: () => void; testID: string }) {
  const { palette: c } = useLook();
  return (
    <View style={s.stepper}>
      <Pressable testID={`${testID}-less`} accessibilityRole="button" accessibilityLabel={`Less ${label}`} onPress={onLess} style={[s.step, { backgroundColor: c.raised }]}><Icon name="minus" size="inline" color={c.ink} /></Pressable>
      <View style={s.stepValue}><Txt role="strong" center>{value}</Txt>{unit ? <Txt role="small" tone="soft" center>{unit}</Txt> : null}</View>
      <Pressable testID={`${testID}-more`} accessibilityRole="button" accessibilityLabel={`More ${label}`} onPress={onMore} style={[s.step, { backgroundColor: c.raised }]}><Icon name="plus" size="inline" color={c.ink} /></Pressable>
    </View>
  );
}

export function BeginStep({ a, set, edits, onAnswers, onSafety, unwell, kept, onUnkeep }: StepProps & { onSafety: () => void; /** They stopped a workout because they felt unwell. */ unwell: boolean; kept: string | null; onUnkeep: () => void }) {
  const { palette: c } = useLook(), [signs, setSigns] = useState(false), hold = holdFirst(a) || unwell, open = !hold && (a.symptoms === null || a.condition === null), [unsaid] = useState(a.care.length > 0 && a.changing === null), short = useWindowDimensions().height < SIZE.short, moves = planMoves(a, edits), first = upcoming(a, new Date(), 1)[0];
  return (
    <>
      <Heading title={hold ? 'Check first, then begin' : 'Your first workout is ready'} lead={hold ? (short || unwell && !holdFirst(a) ? undefined : 'Speak to a doctor before you start. Everything you chose is kept.') : `Planned for ${first?.label ?? 'your first day'}. Nothing starts until you say so.`} />
      {hold ? <Notice text={unwell ? 'You stopped because you did not feel well. If you had a warning sign, speak to a doctor before you train again. Form cannot assess it.' : 'One of your answers suggests getting advice before you begin. Form cannot assess it.'} /> : null}
      {unsaid ? <View style={[s.unasked, { backgroundColor: c.raised }]}><Txt role="strong">One thing you did not say</Txt><Txt>{`Is the trouble with your ${careNames(a)} new, severe or getting worse?`}</Txt><Tabs<Changing | 'unset'> label="Is it new, severe or getting worse?" testID="sources-begin-changing" value={a.changing ?? 'unset'} options={[{ id: 'no', title: 'No' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' }]} onChange={(x) => x !== 'unset' && set({ changing: x })} />{a.changing === 'no' ? <Txt role="meta">Thank you. Keep to a range that feels comfortable.</Txt> : null}</View> : null}
      <View style={[s.card, { backgroundColor: c.wash }]}><Txt role="heading">Full body, first workout</Txt><Txt tone="soft">{`About ${a.minutes} minutes · ${countOf(moves.length, 'movement')}`}</Txt><Txt style={s.names}>{moves.map((m) => m.name).join(', ')}</Txt><Button label="Change an answer" kind="plain" icon="pencil" onPress={() => onAnswers?.()} testID="sources-begin-answers" style={s.cardButton} /></View>
      {kept ? <UndoLine text={`Kept on this phone for ${kept}.`} onUndo={onUnkeep} testID="sources-unkeep" /> : null}
      {open ? <View style={[s.unasked, { backgroundColor: c.raised }]}><Txt role="strong">You have not answered both safety questions</Txt><Txt>They help decide whether to speak to a doctor first. Your workout does not depend on answering.</Txt><Button label="Answer them now" kind="soft" onPress={onSafety} testID="sources-answer-safety" style={s.unaskedButton} /></View> : null}
      <Pressable testID="sources-begin-signs" accessibilityRole="button" aria-expanded={signs} onPress={() => setSigns((x) => !x)} style={s.disclose}><Txt role="strong" style={s.fill}>When to stop and get help</Txt><Icon name={signs ? 'chevron-up' : 'chevron-down'} size="standard" color={c.ink} /></Pressable>
      <Open open={signs}><StopSigns /></Open>
      <View style={s.gap8}><Txt role="metaStrong" tone="soft">A reminder on training days</Txt><Tabs label="Reminder" testID="sources-reminder" value={a.reminder} options={[{ id: 'none', title: 'None' }, { id: 'morning', title: 'Morning' }, { id: 'evening', title: 'Evening' }]} onChange={(reminder) => set({ reminder })} /></View>
    </>
  );
}
export function Check({ on, onPress, text, testID }: { on: boolean; onPress: () => void; text: string; testID: string }) {
  const { palette: c } = useLook();
  return <Pressable testID={testID} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={text} onPress={onPress} style={s.check}><View style={[s.box, { borderColor: on ? c.mark : c.ring, backgroundColor: on ? c.mark : 'transparent' }]}>{on ? <Icon name="check" size="inline" color={c.page} /> : null}</View><Txt style={s.fill}>{text}</Txt></Pressable>;
}

/** Names the workout and lists what is in it. The only way into the first workout. */
export function ConfirmStart({ a, edits, onStart, onClose, bottom }: Pick<StepProps, 'a' | 'edits'> & { onStart: () => void; onClose: () => void; bottom: number }) {
  const { palette: c } = useLook(), moves = planMoves(a, edits);
  return (
    <View style={[s.confirm, { backgroundColor: c.page, paddingBottom: bottom + S.s20 }]} role="dialog" aria-modal accessibilityViewIsModal testID="sources-confirm">
      <ScrollView style={s.confirmList} contentContainerStyle={s.sheetBody} showsVerticalScrollIndicator={false}>
      <Txt role="title" accessibilityRole="header">Open the first workout?</Txt>
      <Txt tone="soft">{`Full body, about ${a.minutes} minutes. The clock waits until you press start.`}</Txt>
      <View>{moves.map((m) => <View key={m.part} style={s.confirmRow}><Txt role="strong" style={s.fill}>{m.name}</Txt><Txt role="meta" tone="soft">{countOf(m.sets.length, 'set')}</Txt></View>)}</View>
      </ScrollView>
      <Button label="Open workout" icon="arrow-right" onPress={onStart} testID="sources-confirm-start" />
      <Button label="Not now" kind="plain" onPress={onClose} testID="sources-confirm-close" />
    </View>
  );
}


const s = StyleSheet.create({
  fill: { flex: 1 }, gap4: { gap: S.s4 }, gap8: { gap: S.s8 },
  rules: { gap: S.s20 }, ruleHead: { flexDirection: 'row', alignItems: 'baseline', gap: S.s8, flexWrap: 'wrap' }, ruleTitle: { flexShrink: 1 }, own: { minHeight: SIZE.target, justifyContent: 'center' },
  warm: { minHeight: SIZE.day, paddingBottom: S.s8 }, ahead: { gap: S.s20 }, session: { gap: S.s2 },
  move: { marginHorizontal: -S.s16, paddingHorizontal: S.s16, borderRadius: R.block }, moveHead: { minHeight: SIZE.day, paddingVertical: S.s10, flexDirection: 'row', alignItems: 'center', gap: S.s12 }, moveChange: { paddingBottom: S.s8 }, moveBody: { gap: S.s20, paddingTop: S.s8, paddingBottom: S.s12 },
  cue: { flexDirection: 'row', gap: S.s12 }, cueNumber: { width: S.s16 }, setsBleed: { marginHorizontal: -S.s16 }, setsInset: { paddingHorizontal: S.s16 }, sets: { gap: S.s8 }, set: { width: SIZE.setCard, borderRadius: R.field, padding: S.s12, gap: S.s8 }, stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, step: { width: SIZE.target, height: SIZE.target, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' }, stepValue: { flex: 1 },
  swaps: { flexDirection: 'row', flexWrap: 'wrap', gap: S.s8 }, card: { borderRadius: R.block, padding: S.s20, gap: S.s4 }, names: { marginTop: S.s8 }, cardButton: { alignSelf: 'flex-start', marginLeft: -S.s20, marginBottom: -S.s12 }, unasked: { borderRadius: R.block, padding: S.s20, gap: S.s6 }, unaskedButton: { alignSelf: 'flex-start', marginTop: S.s6, borderWidth: S.hair }, check: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: S.s14 }, box: { width: S.s28, height: S.s28, borderRadius: S.s8, borderWidth: SIZE.stroke, alignItems: 'center', justifyContent: 'center' },
  disclose: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center' },
  confirm: { borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingHorizontal: S.s24, paddingTop: S.s28, gap: S.s10, flexShrink: 1 }, sheetBody: { gap: S.s10 }, facts: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: S.s8, marginTop: -S.s16 }, factsText: { flexShrink: 1 }, confirmList: { flexGrow: 0, flexShrink: 1 }, confirmRow: { minHeight: S.s40, flexDirection: 'row', alignItems: 'center', gap: S.s12 },
});
