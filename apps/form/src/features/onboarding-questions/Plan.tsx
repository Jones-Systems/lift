// The first plan, written as a sentence whose underlined words open their reason, then the movements. Swaps and
// removals happen in the row, with Undo beside them.
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Arrive, Say, Set, textStyle, useLook } from './look';
import { daysPhrase, mainCount, moveName, NO_EDITS, placePhrase, shapeOf, type Answers, type Edits, type Pattern, type Plan, type PlanMove } from './model';
import { Help, TextButton, Undo, type OpenSource, Glyph } from './parts';
import { g, type } from './tokens';

/** Browsers otherwise underline the space where a tappable phrase wraps. */
const normalWrap = (Platform.OS === 'web' ? { whiteSpace: 'normal' } : {}) as object;

export type PlanDetail = 'days' | 'minutes' | 'sets' | 'limit' | 'rest';

function Term({ detail, children, spoken, onDetail }: { detail: PlanDetail; children: string; spoken: string; onDetail: (detail: PlanDetail) => void }) {
  const look = useLook();
  return (
    <Text testID={`q-term-${detail}`} accessibilityRole="link" accessibilityLabel={spoken} onPress={() => onDetail(detail)} suppressHighlighting {...({ dataSet: { term: 'yes' } } as object)}
      style={[s.term, normalWrap, { color: look.accent, textDecorationColor: look.accent }]}>{children}</Text>
  );
}

export function PlanPage({ done, plan, onHistory, answers, edits, onEdits, onDetail, onSource, onSources }: {
  /** Said once a workout is finished. */ done: { title: string; text: string } | null; plan: Plan; onHistory: () => void; answers: Answers; edits: Edits; onEdits: (edits: Edits) => void; onDetail: (detail: PlanDetail) => void; onSource: OpenSource; onSources: () => void;
}) {
  const look = useLook();
  const shape = shapeOf(plan);
  const [open, setOpen] = useState<Pattern | null>(null);
  const [change, setChange] = useState<{ slot: Pattern | null; at: number; text: string; before: Edits; out: boolean } | null>(null);
  const apply = (slot: Pattern | null, next: Edits, text: string, out = false) => { setChange({ out, slot, at: plan.moves.findIndex((m) => m.slot === slot), text, before: edits }); onEdits(next); };
  const undo = () => { if (change) onEdits(change.before); setChange(null); };
  // A shorter plan can bring back what was left out. Then nothing is out, and nothing says so.
  const untrue = !!change?.out && !!change.slot && plan.moves.some((m) => m.slot === change.slot);
  const line = change && !untrue ? <Undo key={change.text} text={change.text} onUndo={undo} onClose={() => setChange(null)} /> : null;
  // Undo for a movement left out sits where the movement was.
  const gone = change?.slot && !plan.moves.some((m) => m.slot === change.slot) ? change.at : -1;
  return (
    <>
      <Set text={done ? 'Your plan.' : 'Your first plan.'} testID="q-title" />
      {done ? (
        <Arrive><View style={[s.done, { backgroundColor: look.wash }]} testID="q-plan-done"><View style={s.fill}><Say role="answer">{done.title}</Say><Say role="body" tone="soft">{done.text}</Say></View><TextButton label="See it" onPress={onHistory} testID="q-plan-history" /></View></Arrive>
      ) : null}
      <Arrive index={1}>
        <Text style={[textStyle(look, 'passage'), normalWrap, { color: look.ink, lineHeight: textStyle(look, 'passage').fontSize! * 1.5 }]} maxFontSizeMultiplier={type.passage.cap} testID="q-passage">
          <Term onDetail={onDetail} detail="days" spoken={`${daysPhrase(answers.days)}. Why, and change it`}>{daysPhrase(answers.days)}</Term>
          {', '}<Term onDetail={onDetail} detail="minutes" spoken={`${plan.minutes} minutes. Why, and change it`}>{`${plan.minutes}\u00a0minutes`}</Term>
          {` ${placePhrase(answers)}. `}{plan.moves.length === 0 ? 'Your movements wait until you have been seen. Then this page fills in.' : null}{plan.moves.length ? <>{`${shape.count}, `}
          <Term onDetail={onDetail} detail="sets" spoken={`${shape.sets}. Why`}>{shape.sets}</Term>
          {', stopping '}<Term onDetail={onDetail} detail="limit" spoken="one or two short of your limit. Why">{'one or two short of your\u00a0limit'}</Term>
          {', resting '}<Term onDetail={onDetail} detail="rest" spoken={`Resting ${plan.rest}. Why`}>{plan.rest}</Term>{shape.balance ? '. Then a little balance.' : '.'}</> : null}
        </Text>
      </Arrive>
      {plan.wait && plan.moves.length ? <Arrive index={2}><Say role="body" tone="accent">We do not know what loads your sore area, so this plan waits until you have asked someone.</Say></Arrive> : null}
      <Arrive index={2}><Say role="small" tone="soft">Tap any underlined words to ask why.</Say></Arrive>
      <View style={s.moves}>
        {plan.moves.map((m, i) => (
          <Arrive key={m.slot} index={3 + i}>
            {gone === i ? line : null}
            <Row item={m} open={open === m.slot} onToggle={() => setOpen(open === m.slot ? null : m.slot)} onSource={onSource}
              onSwap={(id) => apply(m.slot, { ...edits, swap: { ...edits.swap, [m.slot]: id } }, `${moveName(id)} is in. ${m.move.name} is out.`)}
              onRemove={m.slot === 'balance' || mainCount(plan) > 2 ? () => { apply(m.slot, { ...edits, removed: [...plan.removed, m.slot] }, `${m.move.name} is out.`, true); setOpen(null); } : undefined}
              undo={change?.slot === m.slot ? line : null} />
          </Arrive>
        ))}
        {gone >= plan.moves.length ? line : null}
      </View>
      {plan.leftOut.length ? <Say role="body" tone="soft">{`Left out until you have been seen: ${plan.leftOut.map((x) => x.covers.toLowerCase()).join('; ')}.`}</Say> : null}
      {change && change.slot === null ? line : null}
      <View style={s.foot}>
        {edits !== NO_EDITS && (Object.keys(edits.swap).length > 0 || edits.removed.length > 0) ? <TextButton label="Return to the original plan" onPress={() => { apply(null, NO_EDITS, 'The original plan is back.'); setOpen(null); }} testID="q-reset" /> : null}
        <TextButton label="Read the research behind it" onPress={onSources} testID="q-all-sources" />
      </View>
    </>
  );
}

function Row({ item, open, onToggle, onSwap, onRemove, onSource, undo }: {
  item: PlanMove; open: boolean; onToggle: () => void; onSwap: (id: string) => void; onRemove?: () => void; onSource: OpenSource; undo: React.ReactNode;
}) {
  const look = useLook();
  const { move, why, note, learned, sets, swaps } = item;
  return (
    <View testID={`q-move-${item.slot}`} style={[s.row, open && { backgroundColor: look.wash }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`${move.name}. ${why}${note ? ` ${note}` : ''}`} onPress={onToggle}
        testID={`q-open-${item.slot}`} style={({ pressed }) => [s.rowHead, pressed && s.pressed]}>
        <View style={s.rowName}><Say role="answer" style={s.fill}>{move.name}</Say><Glyph name={open ? 'chevron-up' : 'chevron-down'} size="standard" color={look.ink} /></View>
        <Say role="body" tone="soft">{why}</Say>
        {note ? <Say role="body" tone="accent">{note}</Say> : null}
        {learned ? <Say role="body" tone="accent">{learned}</Say> : null}
      </Pressable>
      {open ? null : undo}
      {open ? (
        <Arrive style={s.detail}>
          <View style={s.tight}>
            <Say role="small" tone="soft">How to do it</Say>
            {move.how.map((h) => <Say key={h} role="body">{h}</Say>)}
          </View>
          <View style={s.tight}>
            <View style={s.withHelp}><Say role="small" tone="soft" style={s.fill}>Each set</Say><Help label="Why sets stop before your limit" onPress={() => onSource('short')} /></View>
            {sets.map((set, i) => <Say key={i} role="body">{`Set ${i + 1}: ${set.amount}. ${set.load}.`}</Say>)}
          </View>
          {swaps.length ? (
            <View style={s.tight}>
              {undo}
              <Say role="small" tone="soft">Swap it for</Say>
              <View style={s.swaps}>
                {swaps.map((m) => (
                  <Pressable key={m.id} testID={`q-swap-${m.id}`} accessibilityRole="button" accessibilityLabel={`Swap ${move.name} for ${m.name}`} onPress={() => onSwap(m.id)}
                    style={({ pressed }) => [s.swap, { borderColor: look.line }, pressed && s.pressed]}><Say role="strong">{m.name}</Say></Pressable>
                ))}
              </View>
            </View>
          ) : undo}
          {onRemove ? <TextButton label="Leave this one out" onPress={onRemove} testID={`q-remove-${item.slot}`} tone="ink" /> : null}
        </Arrive>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: g.dim },
  term: { textDecorationLine: 'underline' },
  moves: { gap: g.s2, marginHorizontal: -g.s12 },
  row: { borderRadius: g.washRadius, paddingHorizontal: g.s12 },
  rowName: { flexDirection: 'row', alignItems: 'center', gap: g.s12 },
  rowHead: { minHeight: g.s64, paddingVertical: g.s10 },
  detail: { gap: g.s16, paddingBottom: g.s16 },
  tight: { gap: g.s4 },
  withHelp: { flexDirection: 'row', alignItems: 'center', marginVertical: -g.s10 },
  swaps: { flexDirection: 'row', flexWrap: 'wrap', gap: g.s8 },
  swap: { maxWidth: g.full, minHeight: g.target, borderRadius: g.s24, borderWidth: g.stroke, paddingHorizontal: g.s16, paddingVertical: g.s8, justifyContent: 'center' },
  done: { flexDirection: 'row', alignItems: 'center', gap: g.s12, borderRadius: g.washRadius, paddingHorizontal: g.s16, paddingVertical: g.s10 },
  foot: { gap: g.s0 },
});
