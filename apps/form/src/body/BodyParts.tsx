// Presentational Body pieces: the session-only pill, the length field with its other-unit echo, the draft
// pointer and the ratio cards. Everything here is driven by props; there is no storage, network or persistence.
// Motion comes only from ./bodyMotion (the leaf the integration harness replaces): a ratio card whose `animate` is set
// grows its bars and rolls its number once; every other render is at rest.
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { L, t } from '../features/shared/tokens';
import { Panel, PlainAction, Segmented, TextAnswer, Txt } from '../features/shared/ui';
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

/* ---------------- length field ---------------- */

const UNIT_ITEMS: readonly { value: LengthUnit; label: string }[] = [{ value: 'cm', label: 'cm' }, { value: 'mm', label: 'mm' }];

/**
 * The length field and its unit switch. Changing the unit only relabels what was typed; the typed text is never
 * converted. The echo shows the same length in the other unit, so a wrong unit is easy to spot, and it is hidden while
 * the field shows an error.
 */
export function BodyLengthField({ text, unit, error, onText, onUnit }: {
  text: string; unit: LengthUnit; error: string | null; onText: (text: string) => void; onUnit: (unit: LengthUnit) => void;
}) {
  const { large, scaleFor } = useTextScale();
  const echo = error ? null : lengthEcho(text, unit);
  // Lines the unit switch up with the field box itself: the label line and its gap sit above the box.
  const unitOffset = t.type.meta.lineHeight * scaleFor('meta') + t.space.s8 + (L.textAnswer.minHeight - L.segmented.height) / 2;
  return (
    <View>
      <View testID="body-value-row" style={large ? s.lengthStack : s.lengthRow}>
        <View style={s.lengthInput}>
          <TextAnswer label={C.measure.value} testID="body-value" value={text} keyboardType="decimal-pad" autoComplete="off"
            maxLength={8} errorMessage={error} onChangeText={onText} />
        </View>
        <View style={large ? null : { marginTop: unitOffset }}>
          <Segmented<LengthUnit> testID="body-unit" items={UNIT_ITEMS} selected={unit} onSelect={onUnit} />
        </View>
      </View>
      {echo ? (
        <Txt role="meta" tone="secondary" testID="body-value-echo" accessibilityLabel={lengthEchoA11y(text, unit) ?? undefined} style={s.echo}>
          {echo}
        </Txt>
      ) : null}
    </View>
  );
}

/* ---------------- draft pointer ---------------- */

/** Sits above the commit button while answers above need attention. Not announced: each field error announces itself. */
export function DraftPointer({ count }: { count: number }) {
  if (count < 1) return null;
  return <Txt role="meta" tone="error" testID="body-draft-summary" style={s.pointer}>{C.measure.fixAbove(count)}</Txt>;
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
 */
export function RatioCard({ card, advanced, animate = false }: { card: RatioBar; advanced: boolean; animate?: boolean }) {
  const { large } = useTextScale();
  const plays = useRef(animate).current;
  const detail = advanced ? `${card.numerator.mm} mm ÷ ${card.denominator.mm} mm. ${C.results.ratioDetail}` : C.results.ratioDetail;
  const summary = `${card.label}, ${card.valueText}. ${card.numerator.label} ${card.numerator.text}, ${card.denominator.label} ${card.denominator.text}. ${detail}`;
  return (
    <Panel testID={`body-ratio-${card.key}`}>
      <View accessible accessibilityLabel={summary} style={s.card}>
        <View style={large ? s.barLabelStack : s.cardHead}>
          <Txt role="bodyStrong" style={s.flex}>{card.label}</Txt>
          <RatioValue value={card.value} text={card.valueText} animate={plays} format={formatRatio} />
        </View>
        <BarRow label={card.numerator.label} text={card.numerator.text} fraction={card.numerator.fraction} fill={t.color.chart}
          stacked={large} animate={plays} index={0} />
        <BarRow label={card.denominator.label} text={card.denominator.text} fraction={card.denominator.fraction} fill={t.color.chartSelected}
          stacked={large} animate={plays} index={1} />
        <Txt role="meta" tone="secondary">{detail}</Txt>
      </View>
    </Panel>
  );
}

/** A ratio that can't be computed yet: says what is missing and offers one action per missing entry. */
export function RatioGapCard({ gap, onAdd }: { gap: RatioGap; onAdd: (construct: ConstructId, side: Side | null) => void }) {
  const { large } = useTextScale();
  const side = sideLabel(gap.side);
  return (
    <Panel testID={`body-ratio-${gap.key}`} style={s.gap}>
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
    </Panel>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: t.space.s0 },
  pillFull: { alignSelf: 'stretch', marginTop: t.space.s8 },
  pillLarge: { minHeight: L.choice.minHeight },
  lengthRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s12 },
  lengthStack: { flexDirection: 'column', gap: t.space.s8 },
  lengthInput: { flex: 1, minWidth: t.space.s0 },
  echo: { marginTop: t.space.s8 },
  pointer: { textAlign: 'center', marginBottom: t.space.s8 },
  card: { gap: t.space.s12 },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: t.space.s12 },
  bar: { gap: t.space.s4 },
  barLabelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: t.space.s12 },
  barLabelStack: { flexDirection: 'column', gap: t.space.s2 },
  track: { height: t.space.s8, borderRadius: t.radius.capsule, backgroundColor: t.color.line, overflow: 'hidden' },
  gap: { borderWidth: t.stroke.control, borderStyle: 'dashed', borderColor: t.color.line, backgroundColor: t.color.transparent },
  actionLarge: { minHeight: L.choice.minHeight },
});
