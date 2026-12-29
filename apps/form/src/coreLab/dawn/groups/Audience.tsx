import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { look, tones } from './look.tokens';
import { readers, together, type Room } from './model';
import { styles as p, T, TextLink } from './parts';

const { s, r, size, color: c } = look;
/** An empty `rooms` list means private. That is always where a choice starts. */
export type ShareChoice = { rooms: string[]; weights: boolean; minutes: boolean; note?: string };
export const audienceName = (rooms: Room[], ids: readonly string[]) => together(rooms.filter(room => ids.includes(room.group.id)).map(room => room.group.title));

/** Only me, or exactly the groups ticked here. It starts at only me every single time. */
export function Audience({ theme, rooms, from, chosen, choose, posted = [], takeBack }: {
  theme: Theme; rooms: Room[]; from?: string; chosen: readonly string[]; choose(ids: string[]): void; posted?: readonly string[]; takeBack?(id: string): void;
}) {
  const order = [...rooms].sort((a, b) => Number(b.group.id === from) - Number(a.group.id === from));
  const alone = chosen.length === 0;
  return (
    <View style={styles.list}>
      {/* Once a group has it, "Only me" would not be true, so the way back sits on that group instead. */}
      {!posted.length && <Row theme={theme} role="radio" label="Only me" detail="It stays in your own history" selected={alone} onPress={() => choose([])} mark={theme.ink} />}
      {order.map(room => {
        const { group } = room;
        const count = readers(room);
        if (posted.includes(group.id)) return (
          <View key={group.id} style={[styles.row, styles.there]}>
            <Icon name="users-round" size={20} color={theme.muted} />
            <View style={p.fill}><T theme={theme} role="strong">{group.title}</T><T theme={theme} role="note" soft>Shared here</T></View>
            {takeBack && <TextLink theme={theme} icon="undo-2" label={`Take it back from ${group.title}`} text="Take back" onPress={() => takeBack(group.id)} />}
          </View>
        );
        const on = chosen.includes(group.id);
        return <Row key={group.id} theme={theme} role="checkbox" label={group.title} detail={count ? `${count} ${count === 1 ? 'person' : 'people'}, and anyone who joins later` : 'Nobody else yet, and anyone who joins later'} selected={on}
          onPress={() => choose(on ? chosen.filter(id => id !== group.id) : [...chosen, group.id])} mark={tones[group.tone].deep} />;
      })}
    </View>
  );
}
function Row({ theme, role, label, detail, selected, onPress, mark }: { theme: Theme; role: 'radio' | 'checkbox'; label: string; detail: string; selected: boolean; onPress(): void; mark: string }) {
  return (
    <PressFeedback kind="row" accessibilityRole={role} accessibilityLabel={label} accessibilityHint={detail} accessibilityState={{ checked: selected }} onPress={onPress}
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
  there: { backgroundColor: c.card },
  tick: { width: size.faceTiny, height: size.faceTiny, borderRadius: r.full, borderWidth: s.x2, alignItems: 'center', justifyContent: 'center' },
  square: { borderRadius: s.x8 },
});
