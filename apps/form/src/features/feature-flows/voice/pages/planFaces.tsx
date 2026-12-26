// The faces a day can show on the Plan page. Workout days are big paper tickets with the figure on them, today is
// the biggest, a walk is a tall capsule and a free day is a small round stone. Each draws itself at a given
// width so the old face can fold away at its own size while the new one swings in.
import { StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { Icon } from '../../../shared/icons';
import { PaperFigure, type FigureMovement } from '../../../shared/illustration';
import { PressFeedback } from '../../../shared/motionPrimitives';
import { GradientFill, OverFill, T, useFlowEnv, useGlyph } from '../../kit';
import type { PlanDay, PlanItem } from '../model';
import { lettering, t } from '../tokens';
import { plan } from './plan.tokens';
import { today } from './today.tokens';
import { decor, Seal } from './todayParts';

const k = plan.ticket;

/** The movement that stands for a workout on its ticket. */
export const movementFor = (item: PlanItem): FigureMovement => (/back/i.test(item.title) ? 'hinge' : 'squat');

/** A figure held at the deepest point of its movement. */
export function Posed({ movement, size }: { movement: FigureMovement; size: number }) {
  const pose = useSharedValue<number>(today.hand.pose);
  return <PaperFigure movement={movement} state="demo" progress={pose} size={size} />;
}

export type FaceProps = Readonly<{ day: PlanDay; done: boolean; minutes: number; width: number; minHeight: number; onLayout: (height: number) => void; onOpen: () => void }>;

export function DayFace(props: FaceProps) {
  const { day, width, minHeight, onLayout } = props;
  const { large } = useFlowEnv();
  if (day.item?.kind === 'strength') return <WorkoutTicket {...props} />;
  const words = `${day.label} ${day.date}`;
  const glyph = 'standard';
  if (day.item) {
    return (
      <View accessible accessibilityLabel={`${day.long}: ${day.item.title}, ${day.item.minutes} minutes`} onLayout={(event) => onLayout(event.nativeEvent.layout.height)}
        style={[s.walk, large && s.listRow, { width, minHeight }]}>
        <Icon name="footprints" size={glyph} color={t.color.ink} />
        <T role="meta" style={lettering.strong}>{words}</T>
        <T role="meta" style={large ? null : s.centred}>{day.item.title}</T>
        <T role="meta">{`${day.item.minutes} min`}</T>
      </View>
    );
  }
  return (
    <View accessible accessibilityLabel={`${day.long}: free day`} onLayout={(event) => onLayout(event.nativeEvent.layout.height)}
      style={[s.stone, large && s.listRow, { width, minHeight }]}>
      <T role="meta" style={lettering.strong}>{words}</T>
      <T role="meta" tone="secondary">Free</T>
    </View>
  );
}

function WorkoutTicket({ day, done, minutes, width, minHeight, onLayout, onOpen }: FaceProps) {
  const { compact, large } = useFlowEnv();
  const chevron = useGlyph('inline');
  const item = day.item as PlanItem;
  const big = day.today && !done;
  const figure = big ? (compact || large ? k.figureTodayCompact : k.figureToday) : compact || large ? k.figureCompact : k.figure;
  const room = done ? k.sealRoom : large ? (big ? k.textRoomTodayCompact : k.sealRoom) : big ? (compact ? k.textRoomTodayCompact : k.textRoomToday) : compact ? k.textRoomCompact : k.textRoom;
  return (
    <PressFeedback kind="card" testID={`plan-day-${day.id}`} haptic="selection" onPress={onOpen} accessibilityLabel={`${day.long}: ${item.title}, ${minutes} minutes${done ? ', done' : ''}`}
      accessibilityHint="Opens every exercise and set" accessibilityState={{ expanded: false }} onLayout={(event) => onLayout(event.nativeEvent.layout.height)}
      style={[s.ticket, compact && s.ticketCompact, { width, minHeight }, done ? s.ticketDone : big ? s.ticketBig : null]}>
      {done ? null : <GradientFill stops={big ? k.today : k.planned} radius={k.radius} />}
      {done ? (
        <View style={s.seal} {...decor}><Seal size={k.seal} color={today.week.done} /><OverFill><Icon name="check" size={k.glyph} color={today.week.doneInk} /></OverFill></View>
      ) : (
        <View style={s.figure} {...decor}>
          {big ? <PaperFigure movement={movementFor(item)} state="demo" size={figure} /> : <Posed movement={movementFor(item)} size={figure} />}
        </View>
      )}
      <View style={{ paddingRight: room }}>
        <T role="meta" style={lettering.strong}>{day.today ? `Today, ${day.label} ${day.date}` : `${day.label} ${day.date}`}</T>
        <T role={big ? 'sectionTitle' : 'bodyStrong'}>{item.title}</T>
        <View style={s.more}>
          <T role="meta" tone={big ? 'ink' : 'secondary'}>{done ? `Done, ${minutes} min` : `${minutes} min`}</T>
          <OverFill><Icon name="chevron-down" size={chevron} color={t.color.action} /></OverFill>
        </View>
      </View>
    </PressFeedback>
  );
}

const s = StyleSheet.create({
  ticket: { borderRadius: k.radius, borderCurve: 'continuous', padding: k.padding, justifyContent: 'center', boxShadow: k.shadow, overflow: 'hidden' },
  ticketCompact: { padding: k.paddingCompact },
  ticketDone: { backgroundColor: k.done },
  ticketBig: { boxShadow: k.raised },
  centred: { textAlign: 'center' },
  more: { flexDirection: 'row', alignItems: 'center', gap: k.rowGap },
  figure: { position: 'absolute', right: k.figureRight, bottom: k.figureBottom },
  seal: { position: 'absolute', right: k.padding, width: k.seal, height: k.seal, alignItems: 'center', justifyContent: 'center' },
  stone: {
    borderRadius: k.stoneRadius, backgroundColor: k.stone, borderWidth: k.stoneStroke, borderColor: k.stoneEdge, borderStyle: 'dashed', alignItems: 'center',
    justifyContent: 'center',
  },
  walk: { borderRadius: k.stoneRadius, backgroundColor: k.walk, alignItems: 'center', justifyContent: 'center', paddingVertical: k.paddingCompact, boxShadow: k.shadow },
  listRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.s12, paddingHorizontal: t.space.s20, paddingVertical: t.space.s8 },
});
