// What the coach says about the rep on the body: what went well first, then what happened, and at most one thing to try.
// Keeping a cue is a note to yourself for the next set; the plan stays exactly as it was. The change shows where the
// button was, with Undo beside it.
import { StyleSheet, View } from 'react-native';
import { useFlowEnv } from '../kit';
import { review } from './review.tokens';
import type { RepReview } from './reviewModel';
import { tone } from './tone.tokens';
import { Button, useGrown, W } from './ui';

const G = tone.space;

export function CoachWords({ rep, steadiest, comparing, onCompare, kept, keptOther, onKeep, nextSet }: {
  rep: RepReview; steadiest: RepReview | null; comparing: boolean; onCompare: () => void;
  /** This rep's cue is the one being kept, or another rep's is. One at a time: one thing to try is plenty. */
  kept: boolean; keptOther: boolean; onKeep: (keep: boolean) => void;
  /** The number of the set that comes next, or null after the last one: the cue then waits for next time. */
  nextSet: number | null;
}) {
  // Side by side when both labels fit on one line, one above the other when they do not.
  const { width, compact } = useFlowEnv(), room = { minWidth: Math.min((compact ? review.sheet.buttonCompact : review.sheet.button) * useGrown('label', 1.6), width * 0.8) };
  const next = nextSet ? `set ${nextSet}` : 'next time', canCompare = steadiest !== null && steadiest.id !== rep.id;
  return (
    <View testID="review-words" style={s.words} accessibilityLiveRegion="polite">
      <W kind="heading" ink="ink" accessibilityRole="header">{rep.headline}</W>
      <W kind={compact ? 'small' : 'body'} ink="inkSoft">{rep.good}</W>
      {rep.cue && compact ? (
        // A small phone has room for the cue and its buttons on the first screen when the label joins the line.
        <W kind="small" ink="ink" testID="review-cue" style={s.cue}><W kind="small" ink={kept ? 'pine' : 'brassInk'} testID={kept ? 'review-kept' : undefined} style={s.lead}>{kept ? `Kept for ${next}: ` : 'To try: '}</W>{rep.cue}</W>
      ) : rep.cue ? (
        <View testID="review-cue" style={s.cue}>
          <W kind="label" ink={kept ? 'pine' : 'brassInk'} testID={kept ? 'review-kept' : undefined}>{kept ? `Kept for ${next}. Your plan stays the same.` : nextSet ? 'To try next set' : 'To try next time'}</W>
          <W kind="strong" ink="ink">{rep.cue}</W>
        </View>
      ) : null}
      <View style={s.actions}>
        {/* The button and its Undo share one place, so nothing on the sheet moves when a cue is kept. */}
        {rep.cue ? (kept
          ? <Button on="sheet" small kind="quiet" testID="review-keep-undo" label="Undo" icon="rotate-ccw" accessibilityLabel={`Undo, don’t keep this for ${next}`} onPress={() => onKeep(false)} style={[s.action, room]} />
          : <Button on="sheet" small testID="review-keep" label={keptOther ? 'Keep this instead' : `Keep for ${next}`} onPress={() => onKeep(true)} style={[s.action, room]} />
        ) : null}
        {canCompare ? <Button on="sheet" small kind="quiet" testID="review-compare" label={comparing ? `Hide rep ${steadiest.id}` : compact ? `Compare rep ${steadiest.id}` : `Compare with rep ${steadiest.id}`} onPress={onCompare} style={[s.action, room]} /> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  lead: { fontFamily: tone.font.strong }, words: { gap: review.sheet.gap }, cue: { marginTop: G.s6 }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: G.s8, marginTop: G.s10 }, action: { flexGrow: 1, flexBasis: '46%' },
});
