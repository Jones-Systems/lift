import React, { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PresentationProps } from '../model';
import { Receipt } from './Receipt';
import { SetupScreen, type SetupState } from './Setup';
import { Today } from './Today';
import { measures, s } from './tokens';
import { Layout, Tabs } from './ui';
import { Workout } from './Workout';

const initial: SetupState = { step: 'schedule' };

export function Tempo({ j, children }: PresentationProps) {
  const [setup, setSetup] = useState(initial);
  const [width, measure] = useState(measures.phone);
  const { left, right } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const page = j.route.page;
  const tabs = page === 'today' || page === 'plan' || page === 'progress' || page === 'coach';

  useEffect(() => {
    if (tabs || page === 'workout' || page === 'receipt') setSetup(initial);
  }, [page, tabs]);

  if (!tabs && page !== 'setup' && page !== 'workout' && page !== 'receipt') return <>{children}</>;
  const layout = {
    width: width - left - right,
    large: j.large || fontScale > 1.2,
    scale: j.large && fontScale <= 1.2 ? measures.largeScale : 1,
  };
  return <Layout.Provider value={layout}>
    <View style={[s.root, { paddingLeft: left, paddingRight: right }]}
      onLayout={event => measure(event.nativeEvent.layout.width)}>
      {page === 'setup' ? <SetupScreen j={j} state={setup} setState={setSetup} />
        : page === 'today' ? <Today j={j} />
          : page === 'workout' ? <Workout j={j} />
            : page === 'receipt' ? <Receipt j={j} /> : children}
      {tabs && <Tabs j={j} />}
    </View>
  </Layout.Provider>;
}
