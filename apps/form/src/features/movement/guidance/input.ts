// Only the positive input shapes may enter matching. Known refusals and readable
// stops are handled first. No coercion, unknown keys or sparse arrays.
type Check = (value: unknown) => boolean;
type Fields = Readonly<Record<string, Check>>;
const text: Check = value => typeof value === 'string' && !!value.trim() && value.trim() !== 'unknown';
const number: Check = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const flag: Check = value => typeof value === 'boolean';
const token: Check = value => typeof value === 'symbol';
const one = (...choices: unknown[]): Check => value => choices.includes(value);
const anyOf = (...choices: Check[]): Check => value => choices.some(check => check(value));

export function dense(value: unknown): value is readonly unknown[] {
  if (!Array.isArray(value) || Reflect.ownKeys(value).length !== value.length + 1) return false;
  for (let i = 0; i < value.length; i++) if (!Object.hasOwn(value, i)) return false;
  return true;
}

export function plain(value: unknown): value is object {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null) &&
    Reflect.ownKeys(value).length === Object.keys(value).length;
}

function record(required: Fields, optional: Fields = {}, binding?: symbol): Check {
  return value => {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) return false;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key === 'symbol') {
        if (key !== binding) return false;
        continue;
      }
      if (!Object.hasOwn(required, key) && !Object.hasOwn(optional, key)) return false;
      const field = Object.getOwnPropertyDescriptor(value, key);
      if (!field?.enumerable || !('value' in field)) return false;
      if (Object.hasOwn(optional, key) && field.value !== undefined && !optional[key]!(field.value)) return false;
    }
    return Object.entries(required).every(([key, check]) => Object.hasOwn(value, key) && check(Reflect.get(value, key)));
  };
}

function list(item: Check, by?: string): Check {
  return value => {
    if (!Array.isArray(value) || !dense(value)) return false;
    const keys = new Set<unknown>();
    for (let index = 0; index < value.length; index++) {
      if (!item(value[index])) return false;
      // Objects without an ID have their own matching rules (e.g. composite permissions).
      if (!by && typeof value[index] === 'object') continue;
      const key = by ? value[index][by] : value[index];
      if (keys.has(key)) return false;
      keys.add(key);
    }
    return true;
  };
}

const strings = list(text);
const confidence = one('medium', 'high');
const bounds = record({ value: number, low: number, high: number });
const capture = { reviewToken: token, clipToken: token };
const camera = { side: one('left', 'right'), view: one('side') };
const framing = anyOf(
  record({ target: text, status: one('framed'), confidence }),
  record({ target: text, status: one('not_sure'), reason: text }),
  record({ target: text, status: one('unavailable'), reason: text }, {
    fix: record({ code: text, message: text }, { side: camera.side, joint: text }),
  }),
);
const observation = anyOf(
  record({ kind: one('number'), metric: text, estimate: bounds }),
  record({ kind: one('heel'), lifted: one(true), onsetDeg: bounds }),
  record({ kind: one('heel'), lifted: one(false) }),
  record({ kind: one('comparison'), change: one('raised_heels', 'holding_on'), deeper: flag }),
  record({ kind: one('retest'), outcome: one('supports_comparison', 'unchanged', 'worse', 'unknown', 'unclear', 'needs_clinician_decision') }),
  record({ kind: one('reps'), count: number }),
  record({ kind: one('ascent'), directShare: number }),
  record({ kind: one('speed'), result: one('smooth') }),
  record({ kind: one('speed'), result: one('dip'), travelFraction: bounds }),
);
const finding = record({
  ...capture, kind: one('film_finding'), version: one(1), readerVersion: text, observedAtMs: number, expiresAtMs: number,
  filming: record({ ...capture, ...camera, status: one('ready'), confidence, measurements: list(framing, 'target') }),
  applicability: record({ ...camera, exercise: text, variantId: text, setupId: text, purposeId: text, reviewGeneration: number }),
  finding: record({ ...camera, status: one('observed'), confidence, basis: text, rep: anyOf(one(null), number), observation }),
});
const setup = record({ id: text, fixedConditionsId: text,
  changedFactorValue: anyOf(one('flat', 'raised', 'supported', 'unsupported', 'unknown'), record({ unit: text, estimate: bounds })) });
const comparison = record({
  reviewToken: token, protocolId: text, factor: text, registeredAtMs: number, original: setup, trial: setup,
  start: record({ observedAtMs: number, applicability: one('applicable', 'not_applicable', 'unknown', 'needs_clinician_decision') }),
  rows: strings,
}, { minimumChange: number });
const pair = { reviewToken: token, protocolId: text, originalAtMs: number, trialAtMs: number };
const review = record({
  ...camera, reviewToken: token, generation: number, openedAtMs: number, variantId: text, purposeId: text,
  recognition: record({ reviewToken: token, status: one('identified'), exercise: text, pattern: text, confidence, patternConfidence: confidence }),
  confirmation: record({ reviewToken: token, status: one('confirmed'), source: one('person'), exercise: text,
    variantId: text, reviewGeneration: number, confirmedAtMs: number }),
  release: record({ ruleVersion: text, expiresAtMs: number, readerVersion: text, basis: text, retestProtocolIds: strings },
    { fitVersion: text }),
  comparisons: list(comparison, 'protocolId'),
}, {
  confirmedHeelAtMs: number,
  followUp: record({ ...pair, rested: flag }, { independentlyReviewedDepth: flag }),
  retest: record({ ...pair, comparisonProtocolId: text, fixedConditionsId: text, rested: anyOf(flag, one(null)), result: finding }),
});
const decision = { reviewToken: token, checkedAtMs: number, changedAtMs: number, reviewGeneration: number };
const permission = record({ exerciseId: text, setupId: text, goalId: text, equipmentIds: strings }, { easierThanSetupId: text });
const demand = record({ observedLift: text, setupId: text, fitVersion: text },
  { flatFootShinDeg: bounds, pelvisThighFlexionDeg: bounds, independentHingeLimitDeg: bounds });
const context = record({
  exercise: text, reviewGeneration: number, nowMs: number, variantId: text, goalId: text, setupId: text, ruleVersion: text,
  demand: anyOf(one(null), demand), safety: one('eligible_for_review'), review,
  movementRecognitionEnabled: one(true), movementGuidanceEnabled: one(true),
  // The stop reader has already validated the entire check-in and any baseline records.
  safetyInput: record({ ...decision, help: one('clear'), attempt: one('complete'), hold: one(null), checkIn: Boolean },
    { baseline: Boolean, baselineStep: Boolean }),
  eligibility: record({ ...decision, status: one('eligible'), goalId: text, equipmentIds: strings, exclusions: strings,
    permitted: list(permission) }),
});
const check = record({ protocolId: text, instructions: text, keepConstant: strings, supports: text, weakens: text, stopRuleId: text });
const issued = record({ ...capture, signature: text, issuedAtMs: number });

export function validInputs(current: unknown, evidence: readonly unknown[], binding?: symbol): boolean {
  if (!context(current)) return false;
  if (!binding) return Array.isArray(evidence) && list(finding)(evidence);
  const [limit, trial] = evidence;
  const possible = record({ status: one('possible'), observation: finding, questionToCheck: text, confidence,
    alternatives: strings, followUp: check, evidenceIds: strings }, {}, binding);
  return possible(limit) && issued(Reflect.get(limit as object, binding)) && finding(trial);
}
