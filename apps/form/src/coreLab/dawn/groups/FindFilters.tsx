// The filters: six plain questions. Each opens under the row, takes as many answers as someone likes, and says what is on.
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { useRoom } from './DirectoryFrame';
import { chosen, facets, toggle, type Facet, type Filters } from './finding';
import { Words } from './lettering';
import { Rise } from './motion';

/** One answer that is on or off, with a check so color is never the only sign. */
export function Chip({ theme, label, on, press, role = 'checkbox', first, bed = crew.color.sand }: {
  theme: Theme; label: string; on: boolean; press(): void; role?: 'checkbox' | 'radio';
  /** With nothing chosen yet, this is where the keyboard enters a set of radios. */
  first?: boolean;
  /** Its color while it is off, chosen to stand out from what is behind it. */
  bed?: string;
}) {
  return (
    <PressFeedback haptic="selection" accessibilityLabel={label} {...choiceProps(role, on, press)}
      {...(Platform.OS === 'web' && first ? { tabIndex: 0 as const } : {})}
      style={[styles.chip, { backgroundColor: on ? theme.action : bed }]}>
      {on && <Icon name="check" size={17} color={theme.onAction} />}
      <Words theme={theme} role="noteStrong" color={on ? theme.onAction : theme.ink} style={styles.label}>{label}</Words>
    </PressFeedback>
  );
}

export function FindFilters({ theme, on, change, open, setOpen }: {
  theme: Theme; on: Filters; change(on: Filters): void; open?: Facet; setOpen(key?: Facet): void;
}) {
  const shown = facets.find(facet => facet.key === open);
  const picked = chosen(on);
  const { narrow, large, gutter } = useRoom();
  const marks = picked.map(({ key, value, label }) => (
    <PressFeedback key={value} accessibilityLabel={`Remove ${label}`} onPress={() => change(toggle(on, key, value))} style={[styles.chip, { backgroundColor: theme.soft }]}>
      <Words theme={theme} role="noteStrong" color={theme.action} style={styles.label}>{label}</Words>
      <Icon name="x" size={17} color={theme.action} />
    </PressFeedback>
  ));
  return (
    <View style={styles.all}>
      <View style={styles.wrap} role="group" accessibilityLabel="Filters">
        {facets.map(({ key, label }) => {
          const count = on[key].length;
          const here = key === open;
          return (
            <PressFeedback key={key} accessibilityLabel={count ? `${label}, ${count} chosen` : label} accessibilityState={{ expanded: here }}
              onPress={() => setOpen(here ? undefined : key)}
              style={[styles.menu, { backgroundColor: here ? crew.color.warm : crew.color.sand }]}>
              <Words theme={theme} role="noteStrong" style={styles.label}>{label}</Words>
              <Icon name={here ? 'chevron-up' : count ? 'check' : 'chevron-down'} size={17} color={theme.action} />
            </PressFeedback>
          );
        })}
      </View>
      {shown && (
        <Rise key={shown.key} distance={10}>
          <View style={styles.panel} role="group" accessibilityLabel={shown.question}>
            <Words theme={theme} role="strong">{shown.question}</Words>
            <View style={styles.wrap}>
              {shown.choices.map(({ value, label }) => (
                <Chip key={value} theme={theme} bed={theme.card} label={label} on={on[shown.key].includes(value)} press={() => change(toggle(on, shown.key, value))} />
              ))}
            </View>
          </View>
        </Rise>
      )}
      {picked.length > 0 && !shown && (narrow || large ? (
        // One row that goes sideways, so the groups are never pushed out of sight by what was asked for.
        <ScrollView horizontal showsHorizontalScrollIndicator={false} role="group" accessibilityLabel="What’s on" keyboardShouldPersistTaps="handled"
          style={[styles.lane, { marginHorizontal: -gutter }]} contentContainerStyle={[styles.row, { paddingHorizontal: gutter }]}>{marks}</ScrollView>
      ) : <View style={styles.wrap} role="group" accessibilityLabel="What’s on">{marks}</View>)}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: v3.space.s10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: v3.space.s8 },
  lane: { flexGrow: 0 },
  row: { gap: v3.space.s8 },
  menu: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s5, minHeight: door.find.chip, borderRadius: crew.radius.pill, paddingLeft: door.find.chipX, paddingRight: v3.space.s11 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s6, minHeight: door.find.chip, borderRadius: crew.radius.pill, paddingHorizontal: door.find.chipX, maxWidth: '100%' },
  label: { fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt21, flexShrink: 1 },
  panel: { backgroundColor: crew.color.warmSoft, borderRadius: crew.radius.card, padding: v3.space.s16, gap: v3.space.s12 },
});
