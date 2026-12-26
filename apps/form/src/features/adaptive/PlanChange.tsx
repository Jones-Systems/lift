import type { AdaptiveOption } from '../../../../../services/api/src/planning/adaptive/contracts';
import type { Plan, PlanItem, Preferences } from '../../api/domain';
import { useAnnounce } from '../shared/announce';
import { Gutter, Nav, Notice, OutlineAction, Panel, PrimaryAction, Screen, Section, Stack, Title, Txt } from '../shared/ui';
import { loadLabel, plural, repsRange } from '../training/model';
import { WarningChoices } from './CheckIn';
import { targetLoad } from '../shared/copy';
import { sameMovement } from './replies';
import type { Warning } from './safety';
import { efforts } from './updates';
import type { usePlanChange } from './usePlanChange';

type WarningHandler = { onWarning(value: Warning): void };
type Unit = Preferences['loadUnit'];
const nav = <Nav leading={<Txt role="bodyStrong">Coach</Txt>} />;
const undoLabel = 'Recheck and undo if possible';

function targets(item: PlanItem, unit: Unit, label: string | undefined) {
  const kg = `${item.targetKg} kg`;
  const load = item.targetKg === 0 ? targetLoad(0, unit, label) : unit === 'lb' ? `about ${loadLabel(item.targetKg, unit)} (${kg})` : kg;
  return `${plural(item.setTarget, 'set', 'sets')} · ${repsRange(item.repMin, item.repMax)} · ${load}`;
}

function Movements({ plan, next, names, loads, unit }: {
  plan: Plan; next: AdaptiveOption['plan']; names: ReadonlyMap<string, string>; loads: ReadonlyMap<string, string | undefined>; unit: Unit;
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
              <Txt>{targets(from.item, unit, loads.get(from.item.exerciseId))}</Txt>
            </Stack>}
            {to && label !== 'Unchanged' && <Stack gap="s4">
              <Txt>{`New · ${describe(to)}`}</Txt>
              <Txt>{targets(to.item, unit, loads.get(to.item.exerciseId))}</Txt>
            </Stack>}
          </Panel>
        );
      })}
    </Section>
  );
}

export function ReviewChanges({ plan, option, limitations, unit, names, loads, onApply, onKeep, onWarning }: WarningHandler & {
  plan: Plan; option: AdaptiveOption; limitations: string[]; unit: Unit; names: ReadonlyMap<string, string>; loads: ReadonlyMap<string, string | undefined>;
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
      <Movements plan={plan} next={option.plan} names={names} loads={loads} unit={unit} />
      <Section>
        <Txt accessibilityRole="header" role="sectionTitle">Why this option?</Txt>
        {option.reasons.map((reason, i) => <Txt key={i}>{reason}</Txt>)}
        <Txt accessibilityRole="header" role="bodyStrong">Limits to keep in mind</Txt>
        {limitations.map((text, i) => <Txt key={i}>{text}</Txt>)}
      </Section>
      <Section>
        <Txt>{`Apply changes to replace ${plan.name} in your saved plans. Undo is possible only if your previous plan passes a new check.`}</Txt>
        <PrimaryAction label="Apply changes" onPress={onApply} />
        <OutlineAction label="Back to options" onPress={onKeep} />
      </Section>
      <WarningChoices onWarning={onWarning} />
    </Screen>
  );
}

/** Why a button cannot be used for now. It can change while the page stays, so it is spoken, after the result above it. */
function Reason({ text }: { text: string }) {
  useAnnounce(text, true);
  return <Txt>{text}</Txt>;
}

type Confirmation = NonNullable<ReturnType<typeof usePlanChange>['confirmation']>;
function ChangeDetails({ change, enabled, stale, workoutState, undo, leave, retry }: Confirmation) {
  const applying = change.command[0] === '/v1/adaptive/apply';
  if (change.stage === 'unauthorized') return <Notice kind="error" announce text="Sign in again to continue." />;
  if (change.stage === 'pending') return (
    <>
      <Notice kind="info" announce text={applying ? 'Saving your plan…' : 'Checking whether your previous plan can be restored…'} />
      {applying ? <PrimaryAction label="Apply changes" disabled loading /> : <OutlineAction label={undoLabel} disabled loading />}
    </>
  );
  const unavailable = !enabled ? 'Plan changes are temporarily unavailable.' : null;
  if (stale || change.stage === 'blocked') return (
    <>
      {change.stage === 'confirmed' && <Txt>{`Form recorded the change from version ${change.receipt.fromRevision} to version ${change.receipt.toRevision}.`}</Txt>}
      {change.stage === 'unknown' && <Txt>Form still can’t confirm the original request. Refreshing won’t repeat it.</Txt>}
      <Notice kind="warning" announce text="The plan or check-in may have changed. Refresh your plan before making more changes." />
      {unavailable && <Reason text={unavailable} />}
      <PrimaryAction label="Refresh plan" disabled={!enabled} onPress={leave} />
    </>
  );
  const reason = unavailable ?? (workoutState === 'idle' ? null : workoutState === 'active'
    ? 'Plan changes are unavailable during a workout.' : workoutState === 'checking'
      ? 'Checking for an active workout…' : 'Refresh your training history to check for an active workout.');
  if (change.stage === 'unknown') return (
    <>
      <Notice kind="warning" announce text={applying
        ? 'Form couldn’t confirm whether the new plan was saved. Retry sends the same request.'
        : 'Form couldn’t confirm whether the previous plan was restored. Retry sends the same request.'} />
      {reason && <Reason text={reason} />}
      <PrimaryAction label={applying ? 'Retry Apply' : 'Retry Undo'} disabled={!!reason} onPress={retry} />
    </>
  );
  if (change.stage !== 'confirmed') return null;
  const saved = applying ? change.option.plan : change.plan;
  const { fromRevision, toRevision } = change.receipt;
  const warning = applying ? reason : unavailable;
  return (
    <>
      <Notice kind="success" announce text={`Form saved ${saved.name} (${saved.minutes} minutes).`} />
      <Txt>{`Plan version ${fromRevision} updated to version ${toRevision}.`}</Txt>
      <Txt>Your plan may have changed since then.</Txt>
      {applying && <Txt>{`Form will restore ${change.plan.name} (${change.plan.minutes} minutes) only if your plan and training context still pass the check.`}</Txt>}
      {warning && <Reason text={warning} />}
      {applying && <OutlineAction label={undoLabel} disabled={!!reason} onPress={undo} />}
      <PrimaryAction label="Done" disabled={!enabled} onPress={leave} />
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
