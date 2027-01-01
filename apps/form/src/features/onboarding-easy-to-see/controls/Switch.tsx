// A small either-or that stands beside the thing it changes, such as pounds or kilograms beside the weight.
import { Pressable, StyleSheet, View } from 'react-native';
import { Say, useLook } from '../look';
import { M } from '../tokens';

export function Either<T extends string>({ value, options, onChange, label, testID, stacked, tight }: { value: T | null; options: readonly { id: T; label: string; spoken?: string }[]; onChange: (value: T) => void; label: string; testID: string; stacked?: boolean; /** Smaller words, to keep three choices on one line. */ tight?: boolean }) {
  const { c } = useLook();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.all, stacked && s.stacked, { backgroundColor: c.quiet, borderColor: c.quietDown, borderWidth: c.lineWidth }]}>
      {options.map((option) => {
        const on = option.id === value;
        return (
          <Pressable key={option.id} testID={`${testID}-${option.id}`} accessibilityRole="radio" accessibilityLabel={option.spoken ?? option.label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(option.id)}
            style={({ pressed }) => [s.one, stacked ? s.oneStacked : tight && s.tight, on && { backgroundColor: c.action }, pressed && s.pressed]}>
            <Say role={tight && !stacked ? 'small' : on ? 'strong' : 'body'} align="center" color={on ? c.onAction : c.ink}>{option.label}</Say>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  all: { flexDirection: 'row', borderRadius: M.radius, overflow: 'hidden' }, stacked: { flexDirection: 'column', borderRadius: M.tile }, one: { minHeight: M.target, minWidth: M.target, flexGrow: 1, paddingHorizontal: M.gap, paddingVertical: M.hair, alignItems: 'center', justifyContent: 'center' }, tight: { paddingHorizontal: M.hair }, oneStacked: { alignItems: 'flex-start' }, pressed: { opacity: M.faded },
});
