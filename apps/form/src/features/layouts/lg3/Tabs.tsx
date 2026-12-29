// The app's five tabs, under Today only. A workout has the whole screen. This sample holds one path, so the other tabs say so.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { useFlow } from './flow';
import { Rise, T, Tap } from './kit';

export const TABS_HIGH = 60;
const TABS: readonly [string, IconName][] = [['Today', 'house'], ['Plan', 'calendar-days'], ['Workout', 'dumbbell'], ['Coach', 'message-circle'], ['Progress', 'chart-no-axes-combined']];

export function Tabs({ safe }: { safe: number }) {
  const { toneFor } = useFlow(), t = toneFor('today'), [asked, setAsked] = useState<string | null>(null);
  useEffect(() => { if (!asked) return undefined; const id = setTimeout(() => setAsked(null), 2600); return () => clearTimeout(id); }, [asked]);
  return (
    <View style={[s.bar, { height: TABS_HIGH + safe, paddingBottom: safe, backgroundColor: t.bg }]}>
      {asked ? <Rise id={asked} style={[s.note, { backgroundColor: t.fg }]}><T role="label" color={t.onAct} accessibilityLiveRegion="polite">{`${asked} isn’t part of this sample.`}</T></Rise> : null}
      {TABS.map(([name, icon], i) => (
        <Tap key={name} label={name} selected={i === 0} onPress={() => { if (i) setAsked(name); }} testID={`lg3-tab-${name.toLowerCase()}`} style={s.tab}>
          <View style={[s.spot, i === 0 && { backgroundColor: t.lift }]}><Icon name={icon} color={i === 0 ? t.act : t.soft} /></View>
          {/* Tab names keep their size, as the system's own do. */}
          <T role="label" size={13} color={i === 0 ? t.fg : t.soft} numberOfLines={1} style={s.name}>{name}</T>
        </Tap>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', paddingHorizontal: 6, zIndex: 60 }, tab: { flex: 1, gap: 1 }, spot: { width: 54, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }, name: { fontSize: 13, lineHeight: 17 },
  note: { position: 'absolute', bottom: '100%', alignSelf: 'center', left: 60, right: 60, borderRadius: 22, paddingVertical: 10, alignItems: 'center' },
});
