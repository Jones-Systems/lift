// Body entry polish helpers: field-level error placement, the other-unit echo, step numbering and direction, and ratio cards.
// Pure and memory-only. Runtime imports are limited to ./session (values) and ./copy (strings); nothing here
// touches React, native modules, storage, network or telemetry, and no value is logged or kept.
import { BODY_COPY as C, DRAFT_ERROR_COPY, sideLabel } from './copy';
import {
  CONSTRUCTS, RATIOS, formatLength, formatRatio, measurementId, parseLength,
  type BodyRoute, type BodySessionState, type ConstructId, type DraftError, type LengthUnit, type RatioId, type RatioResult,
  type ReportedMeasurement, type Side,
} from './session';

/* ---------------- entry labels ---------------- */

/** `Upper arm · Left`, or the construct alone when it has no side. */
export function measurementLabel(m: Pick<ReportedMeasurement, 'construct' | 'side'>): string {
  const side = sideLabel(m.side);
  return side ? `${CONSTRUCTS[m.construct].label} · ${side}` : CONSTRUCTS[m.construct].label;
}

/* ---------------- add versus update ---------------- */

/**
 * What the commit button will do, so its wording can say so. `update` changes the entry being edited; `replace` is a new
 * entry for a construct and side that already has one, which the reducer replaces rather than duplicates; `add` is
 * everything else (including a draft that isn't complete enough to know which entry it is).
 */
export type CommitIntent =
  | { kind: 'add' }
  | { kind: 'update' | 'replace'; id: string; label: string; text: string };

export function commitIntent(state: Pick<BodySessionState, 'draft' | 'editing' | 'measurements'>): CommitIntent {
  const { draft, editing, measurements } = state;
  const describe = (kind: 'update' | 'replace', m: ReportedMeasurement): CommitIntent =>
    ({ kind, id: m.id, label: measurementLabel(m), text: formatLength(m) });
  if (editing) {
    const edited = measurements.find((m) => m.id === editing);
    return edited ? describe('update', edited) : { kind: 'add' };
  }
  if (!draft.construct) return { kind: 'add' };
  const sided = CONSTRUCTS[draft.construct].sided;
  if (sided && !draft.side) return { kind: 'add' };
  const existing = measurements.find((m) => m.id === measurementId(draft.construct!, sided ? draft.side : null));
  return existing ? describe('replace', existing) : { kind: 'add' };
}

/* ---------------- unit echo ---------------- */

/** The same length in the other unit. Display only: the typed text and unit are never rewritten. */
function otherUnit(text: string, unit: LengthUnit): { amount: string; unit: LengthUnit } | null {
  const parsed = parseLength(text, unit);
  if (!parsed.ok) return null;
  // `mm` is already whole millimetres; centimetres show one decimal, like every other length on these screens.
  return unit === 'cm' ? { amount: String(parsed.mm), unit: 'mm' } : { amount: (parsed.mm / 10).toFixed(1), unit: 'cm' };
}

/**
 * `178` cm → `= 1780 mm`; `178` mm → `= 17.8 cm`. Null while the text is not a valid length, so a half-typed or
 * rejected value never gets an equivalent. No thousands separator.
 */
export function lengthEcho(text: string, unit: LengthUnit): string | null {
  const other = otherUnit(text, unit);
  return other ? C.measure.echo(`${other.amount} ${other.unit}`) : null;
}

/** Spoken form of the echo (`Same as 1780 millimetres`). Null exactly when `lengthEcho` is null. */
export function lengthEchoA11y(text: string, unit: LengthUnit): string | null {
  const other = otherUnit(text, unit);
  return other ? C.measure.echoA11y(`${other.amount} ${C.measure.spoken[other.unit]}`) : null;
}

/* ---------------- field-level errors ---------------- */

export type FieldKey = 'construct' | 'side' | 'value' | 'measuredBy';

/** Top-to-bottom order of the fields on the Measure page; the first error in this order is the one to look at first. */
export const FIELD_ORDER: readonly FieldKey[] = ['construct', 'side', 'value', 'measuredBy'];

function fieldOf(error: DraftError): FieldKey {
  if (error === 'construct_missing') return 'construct';
  if (error === 'side_missing') return 'side';
  if (error === 'measured_by_missing') return 'measuredBy';
  return 'value';
}

/** The first error for each field, in the order the reducer reported them. */
export function errorsByField(errors: readonly DraftError[]): Partial<Record<FieldKey, DraftError>> {
  const byField: Partial<Record<FieldKey, DraftError>> = {};
  for (const error of errors) {
    const field = fieldOf(error);
    if (!(field in byField)) byField[field] = error;
  }
  return byField;
}

/** The highest field on the page that has an error. The reducer reports value errors before side errors, so this does not use report order. */
export function firstErrorField(errors: readonly DraftError[]): FieldKey | null {
  const byField = errorsByField(errors);
  return FIELD_ORDER.find((field) => field in byField) ?? null;
}

export type DraftErrorSummary = {
  /** The highest field on the page that needs attention: where the page sends focus. */
  field: FieldKey;
  /** How many fields need attention (not how many errors: a field shows one at a time). */
  count: number;
  /** That field's message, exactly as it shows under the field. */
  message: string;
  /** The one thing a screen reader hears for the rejected commit. */
  text: string;
};

/**
 * One prioritized summary for a rejected commit, in place of every field speaking at once: the count, then the message
 * of the highest field on the page. Null when nothing needs attention.
 */
export function draftErrorSummary(errors: readonly DraftError[]): DraftErrorSummary | null {
  const field = firstErrorField(errors);
  if (!field) return null;
  const byField = errorsByField(errors);
  const message = DRAFT_ERROR_COPY[byField[field]!];
  const count = Object.keys(byField).length;
  return { field, count, message, text: C.measure.attention(count, message) };
}

/* ---------------- step numbering ---------------- */

/** Purpose 1 · protocol 2 · measure 3 · results 4. Overview, limits and choices are outside the numbered steps. */
export function bodyStepIndex(route: BodyRoute): 1 | 2 | 3 | 4 | null {
  switch (route) {
    case 'purpose': return 1;
    case 'protocol': return 2;
    case 'measure': return 3;
    case 'results': return 4;
    default: return null;
  }
}

/* ---------------- step direction ---------------- */

/** Which way a page enters from. Mirrors the shared flow-step directions without importing them. */
export type BodyStepDirection = 'forward' | 'back' | 'none';

/** Why the page changed: a Back press, any other navigation, or a new session (a changed account, or cleared values). */
export type BodyNavIntent = 'forward' | 'back' | 'reset';

/**
 * Direction comes from intent, never from the order of the pages: "Add another" and "Add upper arm" both move from
 * Results to Measure, which is earlier in the list but is forward. A new session shows its first page with no travel.
 */
export function bodyStepDirection(intent: BodyNavIntent): BodyStepDirection {
  return intent === 'reset' ? 'none' : intent;
}

/* ---------------- ratio cards ---------------- */

export type RatioBar = {
  /** `${id}` or `${id}-${side}`: the testID suffix, and a stable identity for the card. */
  key: string;
  id: RatioId;
  side: Side | null;
  label: string;
  valueText: string;
  value: number;
  /** `fraction` is this entry's millimetres over the longer of the two, so the longer bar is exactly 1. */
  numerator: { label: string; text: string; mm: number; fraction: number };
  denominator: { label: string; text: string; mm: number; fraction: number };
};

export type RatioGap = {
  key: string;
  label: string;
  needs: { construct: ConstructId; label: string }[];
  side: Side | null;
};

export type RatioCardModel = RatioBar | RatioGap;

export const isRatioGap = (card: RatioCardModel): card is RatioGap => 'needs' in card;

const ratioKey = (id: RatioId, side: Side | null) => (side ? `${id}-${side}` : id);

function ratioLabel(id: RatioId, side: Side | null): string {
  const text = sideLabel(side);
  return text ? `${RATIOS[id].label} · ${text}` : RATIOS[id].label;
}

/** One card per ratio, in the order given. Computed ratios become bars; missing ones become gaps that say what to add. */
export function ratioCards(ratios: readonly RatioResult[]): RatioCardModel[] {
  return ratios.map((ratio): RatioCardModel => {
    const key = ratioKey(ratio.id, ratio.side);
    const label = ratioLabel(ratio.id, ratio.side);
    if (ratio.status === 'missing') {
      return { key, label, side: ratio.side, needs: ratio.needs.map((construct) => ({ construct, label: CONSTRUCTS[construct].label })) };
    }
    const longest = Math.max(ratio.numerator.mm, ratio.denominator.mm);
    return {
      key, id: ratio.id, side: ratio.side, label, value: ratio.value, valueText: formatRatio(ratio.value),
      numerator: {
        label: CONSTRUCTS[ratio.numerator.construct].label, text: formatLength(ratio.numerator), mm: ratio.numerator.mm,
        fraction: ratio.numerator.mm / longest,
      },
      denominator: {
        label: CONSTRUCTS[ratio.denominator.construct].label, text: formatLength(ratio.denominator), mm: ratio.denominator.mm,
        fraction: ratio.denominator.mm / longest,
      },
    };
  });
}

/** How many ratios are ready to review. */
export function computedCount(ratios: readonly RatioResult[]): number {
  return ratios.filter((ratio) => ratio.status === 'computed').length;
}
