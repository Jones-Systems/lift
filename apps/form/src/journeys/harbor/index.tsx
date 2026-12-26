import React from 'react';
import { Pressable, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import type { Journey, PresentationProps, Tab } from '../model';
import { Fade } from '../shared/Fade';
import { Copy, Frame, Symbol, useHarbor } from './controls';
import { Detail, Progress } from './Progress';
import { Setup } from './Setup';
import { Receipt, Today } from './Today';
import { Workout } from './Workout';
import { color, s, size } from './tokens';

const tabs: ReadonlyArray<[Tab, string]> = [
  ['today', 'Today'], ['plan', 'Plan'], ['library', 'Library'], ['progress', 'History'], ['coach', 'Coach'],
];

function Tabs({ j }: { j: Journey }) {
  const { bottom } = useHarbor();
  return <View>
    <Fade tint={color.paper} height={size.fade} />
    <View style={[s.tabBar, { marginBottom: bottom }]} accessibilityRole="tablist">
      {tabs.map(([tab, label]) => {
        const selected = j.route.page === tab;
        const tint = selected ? color.action : color.muted;
        return <Pressable key={tab} accessibilityLabel={label} accessibilityRole="tab" accessibilityState={{ selected }}
          onPress={() => {
            if (!selected) haptic('selection');
            j.select(tab);
          }} style={({ pressed }) => [s.tab, selected && s.tabCurrent, pressed && s.press]}>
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
    case 'receipt': return <Frame j={j}><Receipt j={j} /></Frame>;
    case 'detail': return <Frame j={j}><Detail j={j} /></Frame>;
    default: return <>{children}</>;
  }
}
