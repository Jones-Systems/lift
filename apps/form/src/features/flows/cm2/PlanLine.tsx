// Where a shared thing went in your plan. It stays beside the thing itself, with Change and Undo, for as long as it is there.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { WEEK, type DayId } from './data';
import { color, radius, size, space, stroke } from './tokens';
import { Arrive, Link, T } from './ui';

export const dayOf = (id: DayId) => WEEK.find((d) => d.id === id)!;
export function PlanLine({ day, deep, onDay, onChange, onUndo }: { day: DayId; deep?: boolean; onDay: () => void; onChange: (day: DayId) => void; onUndo: () => void }) {
  const [open, setOpen] = useState(false), d = dayOf(day), tone = deep ? 'onDeep' : 'ink', soft = deep ? 'onDeepSoft' : 'soft', link = deep ? 'onDeep' : 'green';
  return (
    <Arrive>
      <T as="small" tone={tone} live>{d.plan ? `Added to ${d.name}, with your ${d.plan.toLowerCase()}.` : `Added to ${d.name}. That day was free.`}</T>
      <View style={s.row}>
        <Link testID="plan-see" label={`See ${d.name}`} tone={link} onPress={onDay} />
        <Link testID="plan-change" label="Change day" tone={link} expanded={open} onPress={() => setOpen(!open)} />
        <Link testID="plan-undo" label="Undo" icon="undo-2" tone={link} onPress={onUndo} />
      </View>
      {open ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.days}>
          {WEEK.map((w) => {
            const on = w.id === day;
            return (
              <Pressable key={w.id} testID={`plan-day-${w.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${w.name}, ${w.plan ?? 'free'}`} onPress={() => { onChange(w.id); setOpen(false); }}
                style={[s.day, deep && s.dayDeep, on && (deep ? s.onDeep : s.on)]}>
                <T as="smallStrong" tone={tone}>{w.name}</T><T as="small" tone={soft}>{w.plan ?? 'Free'}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </Arrive>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  days: { gap: space.s, paddingBottom: space.xs },
  day: { minHeight: size.button, minWidth: size.dayWide, borderRadius: radius.control, borderWidth: stroke.chosen, borderColor: color.field, backgroundColor: color.field, paddingHorizontal: space.m, paddingVertical: space.s, justifyContent: 'center' },
  dayDeep: { backgroundColor: color.deepRaised, borderColor: color.deepRaised },
  on: { borderColor: color.green }, onDeep: { borderColor: color.onDeep },
});
