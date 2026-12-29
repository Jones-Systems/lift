import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { look, tones } from './look.tokens';
import { together, type Room } from './model';
import { styles as p, T } from './parts';

const { s, r, size, color: c } = look;
/** An empty `rooms` list means private. That is always where a choice starts. */
export type ShareChoice = { rooms: string[]; weights: boolean; minutes: boolean; note?: string };
export const audienceName = (rooms: Room[], ids: readonly string[]) => together(rooms.filter(room => ids.includes(room.group.id)).map(room => room.group.title));

/** Only me, or exactly the groups ticked here. It starts at only me every single time. */
export function Audience({ theme, rooms, from, chosen, choose, posted = [] }: {
  theme: Theme; rooms: Room[]; from?: string; chosen: readonly string[]; choose(ids: string[]): void; posted?: readonly string[];
}) {
  const order = [...rooms].sort((a, b) => Number(b.group.id === from) - Number(a.group.id === from));
  const alone = chosen.length === 0;
  return (
    <View style={styles.list}>
      <Row theme={theme} role="radio" label="Only me" detail="It stays in your own history" selected={alone} onPress={() => choose([])} mark={theme.ink} />
      {order.map(({ group, roster }) => {
        const there = posted.includes(group.id);
        const on = chosen.includes(group.id);
        return <Row key={group.id} theme={theme} role="checkbox" label={group.title} detail={there ? 'Already shared here' : `${roster.length} ${roster.length === 1 ? 'person' : 'people'}, and anyone who joins later`} selected={on || there} disabled={there}
          onPress={() => choose(on ? chosen.filter(id => id !== group.id) : [...chosen, group.id])} mark={tones[group.tone].deep} />;
      })}
    </View>
  );
}
function Row({ theme, role, label, detail, selected, onPress, disabled, mark }: { theme: Theme; role: 'radio' | 'checkbox'; label: string; detail: string; selected: boolean; onPress(): void; disabled?: boolean; mark: string }) {
  return (
    <PressFeedback kind="row" accessibilityRole={role} accessibilityLabel={label} accessibilityHint={detail} accessibilityState={{ checked: selected }} disabled={disabled} onPress={onPress}
      style={[styles.row, { backgroundColor: selected ? mark : c.card }, !selected && { boxShadow: look.shadow }]}>
      <Icon name={role === 'radio' ? 'lock' : 'users-round'} size={20} color={selected ? c.onDeep : theme.muted} />
      <View style={p.fill}>
        <T theme={theme} role="strong" color={selected ? c.onDeep : theme.ink}>{label}</T>
        <T theme={theme} role="note" color={selected ? c.onDeepSoft : theme.muted}>{detail}</T>
      </View>
      <View style={[styles.tick, { borderColor: selected ? c.onDeep : theme.muted }, role === 'checkbox' && styles.square]}>{selected && <Icon name="check" size={16} color={c.onDeep} />}</View>
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  list: { gap: s.x8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: s.x12, borderRadius: r.bubble, minHeight: s.x56, paddingHorizontal: s.x16, paddingVertical: s.x8 },
  tick: { width: size.faceTiny, height: size.faceTiny, borderRadius: r.full, borderWidth: s.x2, alignItems: 'center', justifyContent: 'center' },
  square: { borderRadius: s.x8 },
});
