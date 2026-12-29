import React from 'react';
import { Pressable, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import type { Journey, PresentationProps, Tab } from '../model';
import { Copy, Edge, Frame, Symbol, useHarbor } from './controls';
import { Detail, Progress } from './Progress';
import { Setup } from './Setup';
import { Receipt, Today } from './Today';
import { Sets } from './Sets';
import { Workout } from './Workout';
import { useTone } from './tone';
import { s, size } from './tokens';

const tabs: ReadonlyArray<[Tab, string]> = [
  ['today', 'Today'], ['plan', 'Plan'], ['library', 'Library'], ['progress', 'History'], ['coach', 'Coach'],
];

function Tabs({ j }: { j: Journey }) {
  const { bottom } = useHarbor();
  const tone = useTone();
  return <View>
    {j.route.page !== 'today' && <Edge />}
    <View style={[s.tabBar, { marginBottom: bottom, backgroundColor: tone.surface }]} accessibilityRole="tablist">
      {tabs.map(([tab, label]) => {
        const selected = j.route.page === tab;
        const tint = selected ? tone.action : tone.muted;
        return <Pressable key={tab} accessibilityLabel={label} accessibilityRole="tab" accessibilityState={{ selected }}
          onPress={() => {
            if (!selected) haptic('selection');
            j.select(tab);
          }} style={({ pressed }) => [s.tab, selected && { backgroundColor: tone.chosen }, pressed && s.press]}>
          <Symbol name={tab} tint={tint} width={size.tab} />
          <Copy face="tab" style={[s.center, { color: tint }]}>{label}</Copy>
        </Pressable>;
      })}
    </View>
  </View>;
}

export function Harbor({ j, children }: PresentationProps) {
  const { page } = j.route;
  if (tabs.some(([tab]) => tab === page)) return <Frame j={j}>
    {page === 'today' ? <Today j={j} /> : page === 'progress' ? <Progress j={j} /> : children}
    <Tabs j={j} />
  </Frame>;
  switch (page) {
    case 'setup': return <Frame j={j}><Setup key={j.route.date} j={j} /></Frame>;
    case 'workout': return <Frame j={j}><Workout j={j} /></Frame>;
    case 'sets': return <Frame j={j}><Sets j={j} /></Frame>;
    case 'receipt': return <Frame j={j}><Receipt j={j} /></Frame>;
    case 'detail': return <Frame j={j}><Detail j={j} /></Frame>;
    default: return <>{children}</>;
  }
}
