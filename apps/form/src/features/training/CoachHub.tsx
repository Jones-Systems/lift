// The Coach tab: a hub for what works now (today's session, movement cues, the week, plan tweaks). No fake chat, no
// input field and no promise of future features. A row whose port is absent is not drawn (no dead rows).
// Today is one quick-action card (what it is, and the one thing to do with it); the week is a pair of tiles; with no
// plan at all, one clear call to create one. Cues and plan tweaks stay lists: they are many of a kind.
import { useRef, type ComponentProps, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Exercise, Plan, ScheduleDay } from '../../api/domain';
import { LoadingSkeleton } from '../../variants/a/components';
import { useTextScale } from '../../variants/a/theme';
import { formatDay, formatTime } from '../schedule/dates';
import type { TodayCard } from '../schedule/today';
import { movementWord } from '../shared/copy';
import { Icon, semanticIcon, type IconName } from '../shared/icons';
import { ReturnAnchor, useFocusReturn } from '../shared/shellChrome';
import { L, t } from '../shared/tokens';
import { AccountRow, Gutter, Nav, Panel, PressFeedback, PrimaryAction, RowGroup, Screen, Section, StatusLine, Title, Txt } from '../shared/ui';
import { HC } from './hubCopy';

const MAX_CUES = 5;

type Tone = 'action' | 'success' | 'secondary';
const TONE: Record<Tone, { ink: string; fill: string }> = {
  action: { ink: t.color.action, fill: t.color.selection },
  success: { ink: t.color.success, fill: t.color.successSurface },
  secondary: { ink: t.color.secondary, fill: t.color.disabledSurface },
};

function Badge({ icon, tone }: { icon: IconName; tone: Tone }) {
  return (
    <View style={[s.badge, { backgroundColor: TONE[tone].fill }]}>
      <Icon name={icon} size={L.icon.inline} color={TONE[tone].ink} />
    </View>
  );
}

/** Today as one card: a badge for its state, what it is, and (when pressable) the one action in the action colour. */
function QuickCard({ icon, tone, label, detail, action, onPress, testID }: {
  icon: IconName; tone: Tone; label: string; detail?: string | null; action?: string; onPress?: () => void; testID: string;
}) {
  const body = (
    <Panel style={s.quick}>
      <Badge icon={icon} tone={tone} />
      <View style={s.quickText}>
        <Txt role="bodyStrong">{label}</Txt>
        {detail ? <Txt role="meta" tone="secondary">{detail}</Txt> : null}
      </View>
      {action ? <Txt role="meta" tone="action">{action}</Txt> : null}
      {onPress ? <Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} /> : null}
    </Panel>
  );
  if (!onPress) return <View testID={testID} accessible accessibilityLabel={[label, detail].filter(Boolean).join(', ')}>{body}</View>;
  return (
    <PressFeedback kind="card" testID={testID} accessibilityLabel={[label, detail, action].filter(Boolean).join(', ')} onPress={onPress}>
      {body}
    </PressFeedback>
  );
}

/** A small secondary action under the Today card. */
function QuickAction({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  return (
    <PressFeedback kind="button" testID={testID} accessibilityLabel={label} onPress={onPress} style={s.chip}>
      <Icon name={icon} size={L.icon.inline} color={t.color.action} />
      <Txt role="bodyStrong" tone="action">{label}</Txt>
    </PressFeedback>
  );
}

function todayContent(props: Pick<CoachHubProps, 'today' | 'onOpenToday' | 'onReschedule' | 'onResume' | 'onCreatePlan'>, anchor: RefObject<View | null>): ReactNode {
  const { today, onOpenToday, onReschedule, onResume, onCreatePlan } = props;
  const nextLine = (next: ScheduleDay | null) => (next ? HC.next(formatDay(next.date, 'short'), next.planName) : null);
  switch (today.kind) {
    case 'loading': return <LoadingSkeleton />;
    case 'active':
      return <QuickCard icon={semanticIcon.timer} tone="action" label={HC.inProgressLine(today.session.planSnapshot.name)}
        action={HC.resume} testID="a-coach-today" onPress={onResume} />;
    case 'scheduled': {
      const label = [today.day.planName, formatTime(today.day.time)].filter(Boolean).join(' · ');
      const detail = today.plan ? `${today.plan.minutes} min · ${movementWord(today.plan.items.length)}` : null;
      return (
        <View style={s.todayStack}>
          <QuickCard icon="calendar-clock" tone="action" label={label} detail={detail} action={HC.open} testID="a-coach-today" onPress={onOpenToday} />
          {onReschedule ? (
            <View ref={anchor} collapsable={false} style={s.chips}>
              <QuickAction icon="calendar" label={HC.reschedule} testID="a-coach-reschedule" onPress={() => onReschedule(today.day, anchor)} />
            </View>
          ) : null}
        </View>
      );
    }
    case 'fallback':
      return <QuickCard icon="circle-play" tone="action" label={today.plan.name} action={HC.open} testID="a-coach-today" onPress={onOpenToday} />;
    case 'rest':
      return <QuickCard icon="sunrise" tone="secondary" label={HC.restLine(nextLine(today.next))} testID="a-coach-today" />;
    case 'done':
      return <QuickCard icon={semanticIcon.success} tone="success" label={`${HC.doneToday} · ${today.day.planName}`} testID="a-coach-today" onPress={onOpenToday} />;
    case 'skipped':
      return <QuickCard icon="skip-forward" tone="secondary" label={`${HC.skippedToday} · ${today.day.planName}`} testID="a-coach-today" onPress={onOpenToday} />;
    case 'noPlan':
      // Zero plans: one clear call, saying what the plan unlocks, with the action itself.
      return onCreatePlan ? (
        <Panel testID="a-coach-zero-plan" style={s.zero}>
          <Badge icon="calendar-plus" tone="action" />
          <Txt role="sectionTitle" accessibilityRole="header">{HC.coachNoPlanTitle}</Txt>
          <Txt role="body" tone="secondary">{HC.coachNoPlanBody}</Txt>
          <PrimaryAction label={HC.createPlan} icon="plus" captureId="a-coach-create-plan" onPress={onCreatePlan} />
        </Panel>
      ) : null;
    case 'firstPlan': case 'preview': return null;
  }
}

/** A row that opens a shell sheet: focus returns to it when the sheet is gone. */
function SheetRow({ onPress, ...row }: ComponentProps<typeof AccountRow> & { onPress: () => void }) {
  return <ReturnAnchor>{mark => <AccountRow {...row} onPress={() => { mark(); onPress(); }} />}</ReturnAnchor>;
}

/**
 * A week tile: icon, name and its summary. Two side by side; stacked at Large text. A tile that opens a shell sheet
 * (`returnFocus`) marks itself so focus comes back to it when the sheet is gone.
 */
function WeekTile({ icon, label, value, onPress, testID, returnFocus, stacked }: {
  icon: IconName; label: string; value: string; onPress: () => void; testID: string; returnFocus?: boolean; stacked: boolean;
}) {
  const ref = useRef<View>(null);
  const focusReturn = useFocusReturn();
  return (
    <View ref={ref} collapsable={false} style={stacked ? undefined : s.tileSlot}>
      <PressFeedback kind="card" testID={testID} accessibilityLabel={`${label}, ${value}`} style={s.tileFill}
        onPress={() => { if (returnFocus) focusReturn.mark(ref); onPress(); }}>
        <Panel style={[s.tile, s.tileFill]}>
          <Badge icon={icon} tone="action" />
          <Txt role="bodyStrong">{label}</Txt>
          <Txt role="meta" tone="secondary">{value}</Txt>
        </Panel>
      </PressFeedback>
    </View>
  );
}

export type CoachHubProps = {
  today: TodayCard; exercises: Record<string, Exercise>; planForCues: Plan | null;
  weekSummary: string; planCount: number; equipmentSummary: string; coachStyle: string; activePlan: Plan | null;
  onOpenToday(): void; onReschedule?: (day: ScheduleDay, opener?: RefObject<View | null>) => void; onResume(): void;
  onOpenCues?: (exerciseId: string) => void; onOpenCuesIndex?: () => void;
  onOpenWeekly?: () => void; onOpenPlans?: () => void; onEditPlan?: (planId: string) => void;
  onOpenEquipment?: () => void; onOpenCoachStyle?: () => void; onCreatePlan?: () => void;
};

export function CoachHub(props: CoachHubProps) {
  const { planForCues, exercises, activePlan, onOpenEquipment, onOpenCoachStyle, onOpenWeekly, onOpenPlans } = props;
  const { large } = useTextScale();
  const cueIds = [...new Set((planForCues?.items ?? []).map(item => item.exerciseId))].slice(0, MAX_CUES);
  const rescheduleAnchor = useRef<View>(null);
  const today = todayContent(props, rescheduleAnchor);
  const tweaks = [
    activePlan && props.onEditPlan ? { id: 'plan', node: (last: boolean) => <AccountRow label={HC.editPlan(activePlan.name)} testID="a-coach-edit-plan"
      onPress={() => props.onEditPlan?.(activePlan.id)} last={last} /> } : null,
    onOpenEquipment ? { id: 'equipment', node: (last: boolean) => <SheetRow label={HC.equipment} value={props.equipmentSummary}
      testID="a-coach-equipment" onPress={onOpenEquipment} last={last} /> } : null,
    onOpenCoachStyle ? { id: 'style', node: (last: boolean) => <SheetRow label={HC.coachStyle} value={props.coachStyle}
      testID="a-coach-style" onPress={onOpenCoachStyle} last={last} /> } : null,
  ].filter((row): row is NonNullable<typeof row> => row !== null);
  const showCues = (cueIds.length > 0 && !!props.onOpenCues) || !!props.onOpenCuesIndex;
  const showWeek = !!onOpenWeekly || !!onOpenPlans;
  return (
    <Screen testID="screen-coach" nav={<Nav leading={<Txt role="bodyStrong">{HC.coachNav}</Txt>} />}>
      <Gutter><Title text="Coach" /></Gutter>
      <Section tight>
        <StatusLine text={HC.coachStatus} testID="a-coach-status" />
        <Txt role="meta" tone="secondary">{HC.coachWorks}</Txt>
      </Section>
      {today ? <RowGroup heading={HC.coachToday}><View testID="a-coach-today-group" style={s.group}>{today}</View></RowGroup> : null}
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
      {showWeek ? (
        <RowGroup heading={HC.yourWeek}>
          <View style={[s.tiles, large && s.tilesStacked]}>
            {onOpenWeekly ? <WeekTile icon="calendar" label={HC.weeklySchedule} value={props.weekSummary} testID="a-coach-weekly"
              onPress={onOpenWeekly} returnFocus stacked={large} /> : null}
            {onOpenPlans ? <WeekTile icon="list-checks" label={HC.plans} value={HC.planCount(props.planCount)} testID="a-coach-plans"
              onPress={onOpenPlans} stacked={large} /> : null}
          </View>
        </RowGroup>
      ) : null}
      {tweaks.length ? <RowGroup heading={HC.planTweaks}>{tweaks.map((row, index) => <View key={row.id}>{row.node(index === tweaks.length - 1)}</View>)}</RowGroup> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  hint: { paddingBottom: t.space.s8 },
  group: { paddingTop: t.space.s8 },
  todayStack: { gap: t.space.s8 },
  quick: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
  quickText: { flex: 1, gap: t.space.s4 },
  badge: { width: L.dayPicker.targetWidth, height: L.dayPicker.targetWidth, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: L.dayPicker.targetWidth, paddingHorizontal: t.space.s16,
    borderRadius: t.radius.capsule, backgroundColor: t.color.selection },
  zero: { gap: t.space.s12, alignItems: 'stretch' },
  tiles: { flexDirection: 'row', gap: t.space.s12, paddingTop: t.space.s8 },
  tilesStacked: { flexDirection: 'column' },
  tileSlot: { flex: 1 },
  tileFill: { flexGrow: 1 },
  tile: { gap: t.space.s8 },
});
