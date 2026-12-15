// The Coach tab: a hub for what works now (today's session, movement cues, the week, plan tweaks). No fake chat, no
// input field and no promise of future features. A row whose port is absent is not drawn (no dead rows).
import { useRef, type ComponentProps, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Exercise, Plan, ScheduleDay } from '../../api/domain';
import { LoadingSkeleton } from '../../variants/a/components';
import { formatDay, formatTime } from '../schedule/dates';
import type { TodayCard } from '../schedule/today';
import { ReturnAnchor } from '../shared/shellChrome';
import { t } from '../shared/tokens';
import { AccountRow, Gutter, Nav, RowGroup, Screen, Section, StatusLine, Title, Txt } from '../shared/ui';
import { HC } from './hubCopy';

const MAX_CUES = 5;

function todayRows(props: Pick<CoachHubProps, 'today' | 'onOpenToday' | 'onReschedule' | 'onResume' | 'onCreatePlan'>, anchor: RefObject<View | null>) {
  const { today, onOpenToday, onReschedule, onResume, onCreatePlan } = props;
  const nextLine = (next: ScheduleDay | null) => (next ? HC.next(formatDay(next.date, 'short'), next.planName) : null);
  switch (today.kind) {
    case 'loading': return <LoadingSkeleton />;
    case 'active':
      return <AccountRow label={HC.inProgressLine(today.session.planSnapshot.name)} value={HC.resume} testID="a-coach-today" onPress={onResume} last />;
    case 'scheduled': {
      const label = [today.day.planName, formatTime(today.day.time)].filter(Boolean).join(' · ');
      return (
        <>
          <AccountRow label={label} value={HC.open} testID="a-coach-today" onPress={onOpenToday} last={!onReschedule} />
          {onReschedule ? (
            <View ref={anchor} collapsable={false}>
              <AccountRow label={HC.reschedule} testID="a-coach-reschedule" onPress={() => onReschedule(today.day, anchor)} last />
            </View>
          ) : null}
        </>
      );
    }
    case 'fallback':
      return <AccountRow label={today.plan.name} value={HC.open} testID="a-coach-today" onPress={onOpenToday} last />;
    case 'rest':
      return <AccountRow label={HC.restLine(nextLine(today.next))} testID="a-coach-today" last />;
    case 'done':
      return <AccountRow label={`${HC.doneToday} · ${today.day.planName}`} testID="a-coach-today" onPress={onOpenToday} last />;
    case 'skipped':
      return <AccountRow label={`${HC.skippedToday} · ${today.day.planName}`} testID="a-coach-today" onPress={onOpenToday} last />;
    case 'noPlan':
      return onCreatePlan ? <AccountRow label={HC.createPlan} testID="a-coach-create-plan" onPress={onCreatePlan} last /> : null;
    case 'preview': return null;
  }
}

/** A row that opens a shell sheet: focus returns to it when the sheet is gone. */
function SheetRow({ onPress, ...row }: ComponentProps<typeof AccountRow> & { onPress: () => void }) {
  return <ReturnAnchor>{mark => <AccountRow {...row} onPress={() => { mark(); onPress(); }} />}</ReturnAnchor>;
}

export type CoachHubProps = {
  today: TodayCard; exercises: Record<string, Exercise>; planForCues: Plan | null;
  weekSummary: string; planCount: number; equipmentSummary: string; coachStyle: string; activePlan: Plan | null;
  onOpenToday(): void; onReschedule?: (day: ScheduleDay, opener?: RefObject<View | null>) => void; onResume(): void;
  onOpenCheckIn?: () => void; onOpenCues?: (exerciseId: string) => void; onOpenCuesIndex?: () => void;
  onOpenWeekly?: () => void; onOpenPlans?: () => void; onEditPlan?: (planId: string) => void;
  onOpenEquipment?: () => void; onOpenCoachStyle?: () => void; onCreatePlan?: () => void;
};

export function CoachHub(props: CoachHubProps) {
  const { planForCues, exercises, activePlan, onOpenEquipment, onOpenCoachStyle, onOpenWeekly } = props;
  const cueIds = [...new Set((planForCues?.items ?? []).map(item => item.exerciseId))].slice(0, MAX_CUES);
  const rescheduleAnchor = useRef<View>(null);
  const todayContent = todayRows(props, rescheduleAnchor);
  const tweaks = [
    activePlan && props.onEditPlan ? { id: 'plan', node: (last: boolean) => <AccountRow label={HC.editPlan(activePlan.name)} testID="a-coach-edit-plan"
      onPress={() => props.onEditPlan?.(activePlan.id)} last={last} /> } : null,
    onOpenEquipment ? { id: 'equipment', node: (last: boolean) => <SheetRow label={HC.equipment} value={props.equipmentSummary}
      testID="a-coach-equipment" onPress={onOpenEquipment} last={last} /> } : null,
    onOpenCoachStyle ? { id: 'style', node: (last: boolean) => <SheetRow label={HC.coachStyle} value={props.coachStyle}
      testID="a-coach-style" onPress={onOpenCoachStyle} last={last} /> } : null,
  ].filter((row): row is NonNullable<typeof row> => row !== null);
  const showCues = (cueIds.length > 0 && !!props.onOpenCues) || !!props.onOpenCuesIndex;
  const weekRows = [
    onOpenWeekly ? { id: 'weekly', node: (last: boolean) => <SheetRow label={HC.weeklySchedule} value={props.weekSummary}
      testID="a-coach-weekly" onPress={onOpenWeekly} last={last} /> } : null,
    props.onOpenPlans ? { id: 'plans', node: (last: boolean) => <AccountRow label={HC.plans} value={HC.planCount(props.planCount)}
      testID="a-coach-plans" onPress={props.onOpenPlans} last={last} /> } : null,
  ].filter((row): row is NonNullable<typeof row> => row !== null);
  return (
    <Screen testID="screen-coach" nav={<Nav leading={<Txt role="bodyStrong">{HC.coachNav}</Txt>} />}>
      <Gutter><Title text="Coach" /></Gutter>
      <Section tight>
        <StatusLine text={HC.coachStatus} testID="a-coach-status" />
        {props.onOpenCheckIn
          ? <AccountRow label="Session check-in" testID="a-coach-check-in" onPress={props.onOpenCheckIn} last />
          : <Txt role="meta" tone="secondary">{HC.coachWorks}</Txt>}
      </Section>
      {todayContent ? <RowGroup heading={HC.coachToday}><View testID="a-coach-today-group">{todayContent}</View></RowGroup> : null}
      {showCues ? (
        <RowGroup heading={HC.movementCues}>
          <Txt role="meta" tone="secondary" style={s.hint}>{HC.cuesHint}</Txt>
          {props.onOpenCues ? cueIds.map((id, index) => (
            <AccountRow key={id} label={exercises[id]?.name ?? 'Movement'} value={HC.cues} testID={`a-coach-cue-${id}`}
              onPress={() => props.onOpenCues?.(id)} last={index === cueIds.length - 1 && !props.onOpenCuesIndex} />
          )) : null}
          {props.onOpenCuesIndex ? <AccountRow label={HC.allMovements} testID="a-coach-cues-all" onPress={props.onOpenCuesIndex} last /> : null}
        </RowGroup>
      ) : null}
      {weekRows.length ? <RowGroup heading={HC.yourWeek}>{weekRows.map((row, index) => <View key={row.id}>{row.node(index === weekRows.length - 1)}</View>)}</RowGroup> : null}
      {tweaks.length ? <RowGroup heading={HC.planTweaks}>{tweaks.map((row, index) => <View key={row.id}>{row.node(index === tweaks.length - 1)}</View>)}</RowGroup> : null}
    </Screen>
  );
}

const s = StyleSheet.create({ hint: { paddingBottom: t.space.s8 } });
