import type { AdaptiveOption } from '../../../../../services/api/src/planning/adaptive/contracts';
import type { Plan, PlanItem, Preferences } from '../../api/domain';
import { Gutter, Nav, Notice, OutlineAction, Panel, PrimaryAction, Screen, Section, Stack, Title, Txt } from '../shared/ui';
import { loadLabel, plural, repsRange } from '../training/model';
import { WarningChoices } from './CheckIn';
import { sameMovement } from './replies';
import type { Warning } from './safety';
import { efforts } from './updates';
import type { usePlanChange } from './usePlanChange';

type WarningHandler = { onWarning(value: Warning): void };
type Unit = Preferences['loadUnit'];
const nav = <Nav leading={<Txt role="bodyStrong">Coach</Txt>} />;

function targets(item: PlanItem, unit: Unit) {
  const kg = `${item.targetKg} kg`;
  const load = unit === 'lb' ? `about ${loadLabel(item.targetKg, unit)} (${kg})` : kg;
  return `${plural(item.setTarget, 'set', 'sets')} · ${repsRange(item.repMin, item.repMax)} · ${load}`;
}

function Movements({ plan, next, names, unit }: {
  plan: Plan; next: AdaptiveOption['plan']; names: ReadonlyMap<string, string>; unit: Unit;
}) {
  const index = (items: PlanItem[]) => new Map(items.map((item, i) => [item.id, { item, position: i + 1 }]));
  const before = index(plan.items), after = index(next.items);
  const ids = new Set([...after.keys(), ...before.keys()]);
  const describe = ({ item, position }: { item: PlanItem; position: number }) =>
    `${position}. ${names.get(item.exerciseId) ?? item.exerciseId}`;
  return (
    <Section>
      <Txt role="sectionTitle" accessibilityRole="header">Movements</Txt>
      {Array.from(ids, id => {
        const from = before.get(id), to = after.get(id);
        const label = !from ? 'Added' : !to ? 'Removed' : !sameMovement(from.item, to.item) ? 'Changed'
          : from.position === to.position ? 'Unchanged' : 'Moved';
        return (
          <Panel key={id}>
            <Txt role="bodyStrong">{label}</Txt>
            {from && <Stack gap="s4">
              <Txt>{`${label === 'Unchanged' ? 'Both plans' : 'Current'} · ${describe(from)}`}</Txt>
              <Txt>{targets(from.item, unit)}</Txt>
            </Stack>}
            {to && label !== 'Unchanged' && <Stack gap="s4">
              <Txt>{`New · ${describe(to)}`}</Txt>
              <Txt>{targets(to.item, unit)}</Txt>
            </Stack>}
          </Panel>
        );
      })}
    </Section>
  );
}

export function ReviewChanges({ plan, option, limitations, unit, names, onApply, onKeep, onWarning }: WarningHandler & {
  plan: Plan; option: AdaptiveOption; limitations: string[]; unit: Unit; names: ReadonlyMap<string, string>;
  onApply(): void; onKeep(): void;
}) {
  return (
    <Screen testID="screen-coach" nav={nav}>
      <Gutter><Title text="Review plan changes" /></Gutter>
      <Section tight>
        <Notice kind="info" announce text="Your saved plan is unchanged." />
        <Panel>
          <Txt role="bodyStrong">Current plan</Txt>
          <Txt>{`${plan.name} · ${plan.minutes} minutes`}</Txt>
          <Txt role="bodyStrong">New plan</Txt>
          <Txt>{`${option.plan.name} · ${option.plan.minutes} minutes`}</Txt>
          <Txt>{`Planned effort · ${efforts[option.effort]}`}</Txt>
        </Panel>
      </Section>
      <Movements plan={plan} next={option.plan} names={names} unit={unit} />
      <Section>
        <Txt accessibilityRole="header" role="sectionTitle">Why this option?</Txt>
        {option.reasons.map((reason, i) => <Txt key={i}>{reason}</Txt>)}
        <Txt accessibilityRole="header" role="bodyStrong">Limits to keep in mind</Txt>
        {limitations.map((text, i) => <Txt key={i}>{text}</Txt>)}
      </Section>
      <Section>
        <Txt>{`Apply changes to replace ${plan.name} in your saved plans. You can undo this on the confirmation screen.`}</Txt>
        <PrimaryAction label="Apply changes" onPress={onApply} />
        <OutlineAction label="Back to options" onPress={onKeep} />
      </Section>
      <WarningChoices onWarning={onWarning} />
    </Screen>
  );
}

type Confirmation = NonNullable<ReturnType<typeof usePlanChange>['confirmation']>;
function ChangeDetails({ change, stale, workoutState, undo, leave, retry }: Confirmation) {
  const applying = change.command[0] === '/v1/adaptive/apply';
  if (change.stage === 'unauthorized') return <Notice kind="error" announce text="Sign in again to continue." />;
  if (change.stage === 'pending') return (
    <>
      <Notice kind="info" announce text={applying ? 'Saving your plan…' : 'Restoring your previous plan…'} />
      {applying ? <PrimaryAction label="Apply changes" disabled loading /> : <OutlineAction label="Undo changes" disabled loading />}
    </>
  );
  if (stale || change.stage === 'blocked') return (
    <>
      <Notice kind="warning" announce text="The plan or check-in may have changed. Refresh your plan before making more changes." />
      <PrimaryAction label="Refresh plan" onPress={leave} />
    </>
  );
  const reason = workoutState === 'idle' ? null : workoutState === 'active'
    ? 'Plan changes are unavailable during a workout.' : workoutState === 'checking'
      ? 'Checking for an active workout…' : 'Refresh your training history to check for an active workout.';
  if (change.stage === 'unknown') return (
    <>
      <Notice kind="warning" announce text={applying
        ? 'Form couldn’t confirm whether the new plan was saved. Retry sends the same request to finish saving it.'
        : 'Form couldn’t confirm whether the previous plan was restored. Retry sends the same request to finish restoring it.'} />
      {reason && <Txt accessibilityLiveRegion="polite">{reason}</Txt>}
      <PrimaryAction label={applying ? 'Retry Apply' : 'Retry Undo'} disabled={!!reason} onPress={retry} />
    </>
  );
  if (change.stage !== 'confirmed') return null;
  const saved = applying ? change.option.plan : change.plan;
  const { fromRevision, toRevision } = change.receipt;
  return (
    <>
      <Notice kind="success" announce text={`${saved.name} is saved. ${saved.minutes} minutes planned.`} />
      <Txt>{`Plan version ${fromRevision} updated to version ${toRevision}.`}</Txt>
      {applying && <>
        <Txt>{`Undo restores ${change.plan.name} (${change.plan.minutes} minutes). Undo is available here until you leave or the plan changes.`}</Txt>
        {reason && <Txt accessibilityLiveRegion="polite">{reason}</Txt>}
        <OutlineAction label="Undo changes" disabled={!!reason} onPress={undo} />
      </>}
      <PrimaryAction label="Done" onPress={leave} />
    </>
  );
}

export function ChangeConfirmation({ onWarning, ...confirmation }: Confirmation & WarningHandler) {
  const { change, stale } = confirmation;
  const title = stale || change.stage !== 'confirmed' ? 'Plan change'
    : change.receipt.status === 'applied' ? 'Changes applied' : 'Changes undone';
  return (
    <Screen key={change.stage} testID="screen-coach" nav={nav}>
      <Gutter><Title text={title} /></Gutter>
      <Section><ChangeDetails {...confirmation} /></Section>
      <WarningChoices onWarning={onWarning} />
    </Screen>
  );
}
