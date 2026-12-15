// Presentational Body pieces: the session-only pill, the grouped answer cards and their quiet field errors, the
// length field with its other-unit echo, the draft pointer, the Undo bar, the result rows and the ratio cards.
// Everything here is driven by props; there is no storage, network or persistence.
// Motion comes only from ./bodyMotion (the leaf the integration harness replaces): a ratio card whose `animate` is set
// grows its bars and rolls its number once; every other render is at rest.
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { L, light, t, variantTheme } from '../features/shared/tokens';
import { Panel, PlainAction, PressFeedback, Segmented, TextAnswer, Txt } from '../features/shared/ui';
import { useTextScale } from '../variants/a/theme';
import { RatioFill, RatioValue } from './bodyMotion';
import { BODY_COPY as C, sideLabel } from './copy';
import { lengthEcho, lengthEchoA11y, type RatioBar, type RatioGap } from './entry';
import { formatRatio, type ConstructId, type LengthUnit, type Side } from './session';

/* ---------------- session-only pill ---------------- */

/**
 * "This session only", opening the sheet that explains what that means. In the nav's trailing slot at standard text;
 * at large text it sits under the header instead, as a full-width row (`placement="header"`).
 * No lock glyph yet: `PlainAction.lead` takes only the Open Mat icon set, which has no lock, and the Lucide set lives in
 * `features/shared/icons`, which Body can't import until its motion leaf exists (see the integration harness).
 */
export function SessionOnlyPill({ onPress, placement = 'nav' }: { onPress: () => void; placement?: 'nav' | 'header' }) {
  const { large } = useTextScale();
  return (
    <PlainAction label={C.pill} chevron={null} captureId="body-session-pill" onPress={onPress}
      placement={placement === 'nav' ? 'trailing' : 'leading'}
      style={[placement === 'header' && s.pillFull, large && s.pillLarge]} />
  );
}

/* ---------------- grouped answer cards ---------------- */

/**
 * `active` is the next answer to give (or, after a rejected commit, the first one that needs attention); `error` is
 * any answer that needs attention; `idle` is everything else. Only the border changes, so nothing moves when it does.
 */
export type FieldCardState = 'idle' | 'active' | 'error';

/**
 * One answer on the Measure page as its own card: a heading that VoiceOver focus can be sent to (`headingId`, also its
 * testID), and the controls. The outer view is a direct child of the page's scroll content, so the y its `onLayout`
 * reports is the card's position on the page.
 */
export function FieldCard({ heading, headingId, state, onLayout, testID, children }: {
  heading: string; headingId: string; state: FieldCardState; onLayout?: (event: LayoutChangeEvent) => void;
  testID?: string; children: ReactNode;
}) {
  return (
    <View onLayout={onLayout} style={s.fieldSlot}>
      <View testID={testID} style={[s.fieldCard, state === 'active' && s.fieldCardActive, state === 'error' && s.fieldCardError]}>
        <Txt role="bodyStrong" accessibilityRole="header" captureId={headingId}>{heading}</Txt>
        {children}
      </View>
    </View>
  );
}

/**
 * A field's error under its controls. Deliberately quiet: not an alert and not a live region, so a rejected commit with
 * several errors never has them all speak at once. The Measure page announces one summary and sends focus to the first
 * answer that needs attention instead. The message is its own element (testID `testID`), so it is read in place.
 */
export function BodyFieldError({ message, testID }: { message: string | null; testID: string }) {
  if (!message) return null;
  return (
    <View style={s.fieldError}>
      <View style={s.fieldErrorMark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      <Txt role="meta" tone="error" captureId={testID} style={s.flex}>{message}</Txt>
    </View>
  );
}

/* ---------------- length field ---------------- */

/** Eight characters of a length ("1234.567"), in ems of the body role. */
const LENGTH_FIELD_EMS = 5;

const UNIT_ITEMS: readonly { value: LengthUnit; label: string }[] = [{ value: 'cm', label: 'cm' }, { value: 'mm', label: 'mm' }];

/**
 * The length field and its unit switch. Changing the unit only relabels what was typed; the typed text is never
 * converted. The field's name carries the unit ("Length in cm"), and the echo shows the same length in the other unit,
 * so a wrong unit is easy to spot; the echo is hidden while the field shows an error. The card around it is labelled
 * "Length", so the field itself has no visible label line.
 */
export function BodyLengthField({ text, unit, error, onText, onUnit }: {
  text: string; unit: LengthUnit; error: string | null; onText: (text: string) => void; onUnit: (unit: LengthUnit) => void;
}) {
  const { large, scaleFor } = useTextScale();
  const echo = error ? null : lengthEcho(text, unit);
  // Centres the unit switch on the field box.
  const unitOffset = (L.textAnswer.minHeight - L.segmented.height) / 2;
  // The field keeps room for the eight characters it accepts. Where the row cannot give it that beside the unit
  // switch (a narrow phone at an accessibility text size), the switch wraps under it instead of squeezing it shut.
  const fieldRoom = t.type.body.fontSize * scaleFor('body') * LENGTH_FIELD_EMS + 2 * L.composer.paddingX;
  return (
    <View>
      <View testID="body-value-row" style={large ? s.lengthStack : s.lengthRow}>
        <View testID="body-value-field" style={[s.lengthInput, large ? null : { flexBasis: fieldRoom }]}>
          <TextAnswer testID="body-value" value={text} placeholder={C.measure.valuePlaceholder(unit)} keyboardType="decimal-pad"
            autoComplete="off" maxLength={8} error={!!error} onChangeText={onText} />
        </View>
        <View style={large ? null : { marginTop: unitOffset }}>
          <Segmented<LengthUnit> testID="body-unit" items={UNIT_ITEMS} selected={unit} onSelect={onUnit} />
        </View>
      </View>
      <BodyFieldError message={error} testID="body-value-error" />
      {echo ? (
        <Txt role="meta" tone="secondary" testID="body-value-echo" accessibilityLabel={lengthEchoA11y(text, unit) ?? undefined} style={s.echo}>
          {echo}
        </Txt>
      ) : null}
    </View>
  );
}

/* ---------------- draft pointer ---------------- */

/**
 * Sits above the commit button while answers above need attention. Not announced: the Measure page announces one
 * summary for a rejected commit, and the field errors themselves stay quiet.
 */
export function DraftPointer({ count }: { count: number }) {
  if (count < 1) return null;
  return <Txt role="meta" tone="error" testID="body-draft-summary" style={s.pointer}>{C.measure.fixAbove(count)}</Txt>;
}

/* ---------------- undo ---------------- */

/**
 * The Undo offer after an entry is removed. It lives in the page, not in an app-wide toast, so it can't outlast the
 * session: it shows only while the session holds the removed entry, and every clear takes it away with the session.
 * The message is a focus target (`body-undo-message`), so VoiceOver can land on it when the Remove button goes away.
 */
export function UndoBar({ message, actionLabel, onUndo }: { message: string; actionLabel: string; onUndo: () => void }) {
  const { large } = useTextScale();
  return (
    <View testID="body-undo-bar" style={[s.undo, large && s.undoStack]}>
      <Txt role="meta" captureId="body-undo-message" style={large ? null : s.flex}>{message}</Txt>
      <PlainAction label={C.measure.undo} captureId="body-undo" chevron={null} tone="ink" accessibilityLabel={actionLabel}
        placement={large ? 'leading' : 'trailing'} onPress={onUndo} />
    </View>
  );
}

/* ---------------- result rows ---------------- */

/**
 * One entry on Results, measurements first: the length is the largest thing in the row, with the movement and how it
 * was measured beside it. It reads as one element (label, detail, length) like the shared account rows, and opens the
 * entry for editing. At large text the length moves under the label.
 */
export function MeasurementRow({ label, detail, value, onPress, testID, last }: {
  label: string; detail: string; value: string; onPress: () => void; testID: string; last?: boolean;
}) {
  const { large } = useTextScale();
  return (
    <PressFeedback kind="row" testID={testID} onPress={onPress} accessibilityLabel={`${label}, ${detail}, ${value}`}
      style={[s.result, large && s.resultStack, last && s.resultLast]}>
      <View style={large ? null : s.flex}>
        <Txt role="bodyStrong">{label}</Txt>
        <Txt role="meta" tone="secondary">{detail}</Txt>
      </View>
      <Txt role="value" style={large ? null : s.resultValue}>{value}</Txt>
    </PressFeedback>
  );
}

/* ---------------- ratio cards ---------------- */

function BarRow({ label, text, fraction, fill, stacked, animate, index }: {
  label: string; text: string; fraction: number; fill: string; stacked: boolean; animate: boolean; index: number;
}) {
  return (
    <View style={s.bar}>
      <View style={stacked ? s.barLabelStack : s.barLabelRow}>
        <Txt role="meta" tone="secondary" style={s.flex}>{label}</Txt>
        <Txt role="meta">{text}</Txt>
      </View>
      <View style={s.track}>
        <RatioFill fraction={fraction} color={fill} animate={animate} index={index} />
      </View>
    </View>
  );
}

/**
 * One computed ratio: the value, and the two entries as bars that share a scale so the longer one fills the track.
 * Bars show only what was entered; no reference marks, ranges or comparison wording.
 * `animate` is read once, when the card mounts: the page that shows it marks it seen straight after, which must not
 * stop a roll that has only just begun. Absent or false, the card is at rest from its first frame.
 * `order` is the card's place among the computed cards: its bars start after the bars of the cards above it.
 * A computed card is raised (the theme's panel, plus a soft lift on Open Mat); a gap card is recessed.
 */
export function RatioCard({ card, advanced, animate = false, order = 0 }: { card: RatioBar; advanced: boolean; animate?: boolean; order?: number }) {
  const { large } = useTextScale();
  const plays = useRef(animate).current;
  const detail = advanced ? `${card.numerator.mm} mm ÷ ${card.denominator.mm} mm. ${C.results.ratioDetail}` : C.results.ratioDetail;
  const summary = `${card.label}, ${card.valueText}. ${card.numerator.label} ${card.numerator.text}, ${card.denominator.label} ${card.denominator.text}. ${detail}`;
  return (
    <Panel testID={`body-ratio-${card.key}`} style={s.raised}>
      <View accessible accessibilityLabel={summary} style={s.card}>
        <View style={large ? s.barLabelStack : s.cardHead}>
          <Txt role="bodyStrong" style={s.flex}>{card.label}</Txt>
          <RatioValue value={card.value} text={card.valueText} animate={plays} format={formatRatio} />
        </View>
        <BarRow label={card.numerator.label} text={card.numerator.text} fraction={card.numerator.fraction} fill={t.color.chart}
          stacked={large} animate={plays} index={order * 2} />
        <BarRow label={card.denominator.label} text={card.denominator.text} fraction={card.denominator.fraction} fill={t.color.chartSelected}
          stacked={large} animate={plays} index={order * 2 + 1} />
        <Txt role="meta" tone="secondary">{detail}</Txt>
      </View>
    </Panel>
  );
}

/**
 * A ratio that can't be computed yet: says what is missing and offers one action per missing entry. Drawn as a recessed
 * slot (the sunken surface, no lift) with a dashed control-weight border, so it reads as "still to fill" next to the
 * raised computed cards in every theme; the border meets 3:1 against the slot and the page.
 */
export function RatioGapCard({ gap, onAdd }: { gap: RatioGap; onAdd: (construct: ConstructId, side: Side | null) => void }) {
  const { large } = useTextScale();
  const side = sideLabel(gap.side);
  return (
    <View testID={`body-ratio-${gap.key}`} style={s.gap}>
      <View style={large ? s.barLabelStack : s.cardHead}>
        <Txt role="bodyStrong" style={s.flex}>{gap.label}</Txt>
        <Txt role="value" tone="secondary">—</Txt>
      </View>
      <Txt role="meta" tone="secondary">{C.results.needs(gap.needs.map((need) => need.label))}</Txt>
      {gap.needs.map((need) => {
        const action = C.results.add(need.label);
        return (
          <PlainAction key={need.construct} label={action}
            captureId={`body-ratio-add-${need.construct}${gap.side ? `-${gap.side}` : ''}`}
            accessibilityLabel={side ? `${action}, ${side.toLowerCase()}` : action}
            style={large ? s.actionLarge : undefined}
            onPress={() => onAdd(need.construct, gap.side)} />
        );
      })}
    </View>
  );
}

/** The panel's corner radius in the active theme, so the recessed gap card lines up with the raised cards beside it. */
const panelRadius = variantTheme?.surfaces.panel.radius ?? t.radius.selectedPlan;
/** Concentric with the controls inside a field card (their radius plus the card's padding); square themes stay square. */
const fieldRadius = t.radius.message ? t.radius.message + t.space.s16 : t.radius.message;

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: t.space.s0 },
  pillFull: { alignSelf: 'stretch', marginTop: t.space.s8 },
  pillLarge: { minHeight: L.choice.minHeight },

  fieldSlot: { paddingHorizontal: L.frame.gutter, marginTop: t.space.s16 },
  fieldCard: {
    gap: t.space.s12, padding: t.space.s16, borderRadius: fieldRadius, borderCurve: 'continuous',
    backgroundColor: t.color.surface, borderWidth: t.stroke.control, borderColor: t.color.line,
  },
  // The wider border eats into the padding, so the controls never shift when the state changes.
  fieldCardActive: {
    borderWidth: t.stroke.selection, borderColor: t.color.ink, padding: t.space.s16 - (t.stroke.selection - t.stroke.control),
  },
  fieldCardError: {
    borderWidth: t.stroke.focus, borderColor: t.color.error, padding: t.space.s16 - (t.stroke.focus - t.stroke.control),
  },
  fieldError: { flexDirection: 'row', alignItems: 'stretch', gap: t.space.s8, marginTop: t.space.s4 },
  fieldErrorMark: { width: t.stroke.focus * 2, borderRadius: t.radius.capsule, backgroundColor: t.color.error },

  lengthRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: t.space.s12, rowGap: t.space.s8 },
  lengthStack: { flexDirection: 'column', gap: t.space.s8 },
  lengthInput: { flexGrow: 1, flexShrink: 1, minWidth: t.space.s0 },
  echo: { marginTop: t.space.s8 },
  pointer: { textAlign: 'center', marginBottom: t.space.s8 },

  undo: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, marginBottom: t.space.s8,
    paddingLeft: L.notice.padding, paddingRight: t.space.s4, paddingVertical: t.space.s4,
    borderRadius: t.radius.notice, borderCurve: 'continuous', backgroundColor: t.color.selection,
  },
  undoStack: { flexDirection: 'column', alignItems: 'stretch', paddingTop: L.notice.padding, paddingRight: L.notice.padding },

  result: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.choice.minHeight,
    paddingVertical: t.space.s12, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  resultStack: { flexDirection: 'column', alignItems: 'flex-start', gap: t.space.s4 },
  resultLast: { borderBottomWidth: t.space.s0 },
  resultValue: { textAlign: 'right', fontVariant: ['tabular-nums'] },

  raised: variantTheme ? {} : { boxShadow: light.elevation.e1 },
  card: { gap: t.space.s12 },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: t.space.s12 },
  bar: { gap: t.space.s4 },
  barLabelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: t.space.s12 },
  barLabelStack: { flexDirection: 'column', gap: t.space.s2 },
  track: { height: t.space.s8, borderRadius: t.radius.capsule, backgroundColor: t.color.line, overflow: 'hidden' },
  gap: {
    gap: t.space.s8, borderRadius: panelRadius, borderCurve: 'continuous',
    paddingTop: L.planPanel.paddingTop, paddingHorizontal: L.planPanel.paddingX, paddingBottom: L.planPanel.paddingBottom,
    backgroundColor: light.color.surfaceSunken, borderWidth: t.stroke.control, borderStyle: 'dashed', borderColor: t.color.controlBorder,
  },
  actionLarge: { minHeight: L.choice.minHeight },
});
