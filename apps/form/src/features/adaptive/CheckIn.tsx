import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { AdaptiveRequest, Symptom } from '../../../../../services/api/src/planning/adaptive/contracts';
import type { Plan } from '../../api/domain';
import { useTextScale } from '../../variants/a/theme';
import { useAnnounce } from '../shared/announce';
import { ChoiceRow, Choices, Gutter, Nav, Notice, Panel, PlainAction, PrimaryAction, Screen, Section, Stack, Subtitle, TextAnswer, Title, Txt } from '../shared/ui';
import { isWarning, type Warning } from './safety';
import { answers, efforts, equipmentLabel, goalLabel, issue, lastEfforts, symptoms, validId, type Draft } from './updates';

type Names = ReadonlyMap<string, string>;
const nameOf = (names: Names, id: string) => names.get(id) ?? id;
const keys = (values: string[]) => [...new Set(values.filter(validId))];
const toggle = (values: string[] = [], key: string) => values.includes(key)
  ? values.filter(value => value !== key) : [...values, key];

// A correction must replace the earlier fact. An explicit list bypasses the planner's saved-equipment aliases.
function savedEquipmentFact(equipment: string[]) {
  const values = new Set(equipment);
  if (values.has('machines')) values.add('machine');
  if (values.has('bodyweight')) values.add('wall');
  return [...values];
}

function equipmentSummary(values: string[]) {
  return values.filter(id => !(id === 'machine' && values.includes('machines')) &&
    !(id === 'wall' && values.includes('bodyweight'))).map(equipmentLabel).join(', ') || 'None';
}

export function Summary({ draft, names, heading }: { draft: Draft; names: Names; heading: string }) {
  return (
    <Panel>
      <Txt role="bodyStrong" accessibilityRole="header">{heading}</Txt>
      {draft.symptoms && <Txt>{symptoms[draft.symptoms]}</Txt>}
      {!!draft.minutes && <Txt>{`${Number(draft.minutes)} minutes available`}</Txt>}
      {draft.lastEffort && <Txt>{`Last session · ${lastEfforts[draft.lastEffort]}`}</Txt>}
      {draft.effort && <Txt>{`Today · ${efforts[draft.effort]}`}</Txt>}
      {draft.goal && <Txt>{`Goal · ${goalLabel(draft.goal)}`}</Txt>}
      {draft.equipment && <Txt>{`Equipment · ${equipmentSummary(draft.equipment)}`}</Txt>}
      {draft.avoidExercises && <Txt>{`Leave out · ${draft.avoidExercises.map(id => nameOf(names, id)).join(', ') || 'Nothing'}`}</Txt>}
    </Panel>
  );
}

function Options<K extends string>({ label, labels, value, choose, ids }: {
  label: string; labels: Record<K, string>; value?: K; choose: (id: K) => void; ids?: K[];
}) {
  return <Choices label={label}>{(ids ?? Object.keys(labels) as K[]).map(id =>
    <ChoiceRow key={id} title={labels[id]} selected={value === id} onPress={() => choose(id)} />)}</Choices>;
}

const common: Symptom[] = ['none', 'familiar_stable_soreness', 'uncertain', 'head_injury_on_anticoagulant'];
const warnings = (Object.keys(symptoms) as Symptom[]).filter(isWarning);

const SETTLE_MS = 500;
/** A warning sign can take the place of the button that opened its page, under the second tap of a double-tap.
 *  Reporting one stops Coach until the app is opened again, so the list takes no touches until it could have been read. */
function Settled({ list, children }: { list?: boolean; children: ReactNode }) {
  const shownAt = useRef(0);
  useLayoutEffect(() => { shownAt.current = performance.now(); }, [list]);
  return <View onStartShouldSetResponderCapture={() => performance.now() - shownAt.current < SETTLE_MS}>{children}</View>;
}

export function WarningChoices({ onWarning, reports }: {
  onWarning: (value: Warning) => void; reports?: ReadonlySet<Warning>;
}) {
  const [expanded, setExpanded] = useState(false);
  if (reports && !expanded) {
    return <Section><PlainAction label="Other warning signs" onPress={() => setExpanded(true)} /></Section>;
  }
  return (
    <Section>
      <Txt role="bodyStrong" accessibilityRole="header">{reports ? 'Other warning signs' : 'New symptoms'}</Txt>
      <Settled>
        <Choices multi>
          {warnings.filter(value => !reports?.has(value)).map(value =>
            <ChoiceRow multi key={value} title={symptoms[value]} selected={false} onPress={() => onWarning(value)} />)}
        </Choices>
      </Settled>
    </Section>
  );
}

export function CheckIn({ plan, request, names, goals, equipment, uncertain, onUncertain, onConfirm, onWarning }: {
  plan: Plan; request: AdaptiveRequest; names: Names; goals: string[]; equipment: string[];
  uncertain: boolean; onUncertain(value: boolean): void;
  onConfirm: (draft: Draft) => void;
  onWarning: (value: Warning) => void;
}) {
  const previous = answers(request);
  const [input, setDraft] = useState(previous);
  const opened = useRef(input);
  const draft: Draft = uncertain ? { ...input, symptoms: 'uncertain' } : input;
  const [review, setReview] = useState(false);
  const [allSymptoms, setAllSymptoms] = useState(uncertain);
  const [details, setDetails] = useState(!!(draft.goal || draft.equipment || draft.avoidExercises));
  const update = (patch: Partial<Draft>) => setDraft(current => ({ ...current, ...patch }));
  const savedGoals = keys(goals), savedEquipment = keys(equipment);
  const chooseEquipment = (id?: string) => {
    const selection = id ? toggle(draft.equipment?.filter(value => savedEquipment.includes(value)), id) : [];
    const clear = !selection.length && (id !== undefined || draft.equipment?.length === 0);
    update({ equipment: clear ? undefined : selection });
  };
  const reviewed = !draft.equipment && previous.equipment ? { ...draft, equipment: savedEquipmentFact(equipment) } : draft;
  const reason = issue(reviewed, previous);
  // The page opens with this line already on it; only a change made here needs saying.
  useAnnounce(input === opened.current ? null : reason);
  const movements = keys(plan.items.map(item => item.exerciseId));
  const correction = !!request.turns.length;
  const nav = <Nav leading={<Txt role="bodyStrong">Coach</Txt>} />;
  // At large text these two would cover the whole page on a small phone, so they follow the answers instead.
  const { large } = useTextScale();
  const finish = !review && (
    <Stack gap="s4">
      {reason && <Txt tone="secondary">{reason}</Txt>}
      <PrimaryAction label="Review answers" disabled={!!reason} onPress={() => { if (!reason) setReview(true); }} />
    </Stack>
  );
  return (
    <Screen key={review ? 'review' : uncertain ? 'uncertain' : 'edit'} testID="screen-coach" nav={nav} footer={large ? null : finish}
      focusTitle={!uncertain}>
      {uncertain && <Section tight><Notice kind="warning" announce
        text="Stop exercising. If you’re unsure about symptoms, get medical advice before training. For chest pain, severe trouble breathing or sudden weakness, call local emergency services now." /></Section>}
      <Gutter>
        <Title text={review ? 'Check your answers' : 'How are you today?'} />
        <Subtitle text={`${plan.name} · ${plan.minutes} min planned`} />
      </Gutter>
      {correction && <Section tight><Summary heading="Last confirmed" draft={previous} names={names} /></Section>}
      {review ? (
        <Section>
          <Summary heading="Today’s check-in" draft={reviewed} names={names} />
          <Txt>Form will compare these answers with your saved plan and past feedback when available. Your plan won’t change.</Txt>
          {correction && <Txt>Only changed answers replace earlier ones. If nothing changed, you’ll confirm all answers again.</Txt>}
          <PrimaryAction label="Confirm and check" onPress={() => { if (!reason) onConfirm(reviewed); }} />
          <PlainAction label="Edit answers" onPress={() => setReview(false)} />
        </Section>
      ) : (
        <>
          <Section>
            <Txt role="bodyStrong" accessibilityRole="header">Symptoms and recent injuries</Txt>
            <Settled list={allSymptoms}>
              <Options label="Symptoms and recent injuries" labels={symptoms} ids={allSymptoms ? undefined : common} value={draft.symptoms}
                choose={value => {
                  if (isWarning(value)) {
                    onWarning(value);
                    return;
                  }
                  onUncertain(value === 'uncertain');
                  if (value !== 'uncertain') update({ symptoms: value });
                  setAllSymptoms(value === 'uncertain');
                }} />
            </Settled>
            {!allSymptoms && <PlainAction label="More symptoms" onPress={() => setAllSymptoms(true)} />}
          </Section>
          <Section tight>
            <Txt role="sectionTitle" accessibilityRole="header">What’s different?</Txt>
            <Txt tone="secondary">Add only what you want Form to consider today.</Txt>
            <TextAnswer label="Minutes available" value={draft.minutes} onChangeText={minutes => update({ minutes })}
              keyboardType="number-pad" testID="coach-minutes" />
          </Section>
          <Section tight>
            <Txt role="bodyStrong" accessibilityRole="header">Today’s effort</Txt>
            <Options label="Today’s effort" labels={efforts} value={draft.effort} choose={effort => update({ effort })} />
          </Section>
          <Section tight>
            <Txt role="bodyStrong" accessibilityRole="header">How did your last session feel?</Txt>
            <Options label="How did your last session feel?" labels={lastEfforts} value={draft.lastEffort} choose={lastEffort => update({ lastEffort })} />
          </Section>
          {details ? (
            <>
              {!!savedGoals.length && <Section tight>
                <Txt role="bodyStrong" accessibilityRole="header">Which goal matters today?</Txt>
                <Choices label="Which goal matters today?">{savedGoals.map(id => <ChoiceRow key={id} title={goalLabel(id)}
                  selected={draft.goal === id} onPress={() => update({ goal: id })} />)}</Choices>
              </Section>}
              <Section tight>
                <Txt role="bodyStrong" accessibilityRole="header">Available equipment</Txt>
                <Txt tone="secondary">Choose everything you have today. Leave all boxes unchecked to use your saved preferences.</Txt>
                <Choices multi label="Available equipment">
                  {savedEquipment.map(id => <ChoiceRow multi key={id} title={equipmentLabel(id)}
                    selected={!!draft.equipment?.includes(id)} onPress={() => chooseEquipment(id)} />)}
                  <ChoiceRow multi title="No equipment" selected={draft.equipment?.length === 0} onPress={() => chooseEquipment()} />
                </Choices>
                {draft.equipment ? <PlainAction label="Use saved preferences" onPress={() => update({ equipment: undefined })} />
                  : <Txt tone="secondary">{`Saved preferences · ${equipmentSummary(equipment)}`}</Txt>}
              </Section>
              <Section tight>
                <Txt role="bodyStrong" accessibilityRole="header">Movements to leave out</Txt>
                <Choices multi label="Movements to leave out">{movements.map(id => <ChoiceRow multi key={id} title={nameOf(names, id)}
                  selected={!!draft.avoidExercises?.includes(id)} onPress={() => update({ avoidExercises: toggle(draft.avoidExercises, id) })} />)}</Choices>
              </Section>
            </>
          ) : <Section tight><PlainAction label="More session details" onPress={() => setDetails(true)} /></Section>}
          <Section>
            <PlainAction label={correction ? 'Restore previous answers' : 'Clear answers'} chevron={null}
              onPress={() => {
                setDraft(previous);
                setAllSymptoms(false);
              }} />
          </Section>
          {large && <Section tight>{finish}</Section>}
        </>
      )}
    </Screen>
  );
}
