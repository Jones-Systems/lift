// Theme T4, Grounded Outdoors: the whole app shell for this theme.
import { useFonts } from 'expo-font';
import { KeyboardAvoidingView, Platform, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { VariantProps } from '../../types';
import { SimulatedChrome } from '../../variants/a/frame';
import { DemoProvider, useDemo, useRoom } from '../t3t4-core/app';
import { Coach } from './Coach';
import { History } from './History';
import { Plan } from './Plan';
import { Progress } from './Progress';
import { LiveSign, SheetHost, TabRidge } from './stage';
import { Today } from './Today';
import { c, font, size } from './tokens';
import { Workout } from './Workout';

const SCREENS = { today: Today, plan: Plan, workout: Workout, coach: Coach, progress: Progress, history: History } as const;
const files = {
  [font.regular]: require('./fonts/NationalPark_500Medium.ttf'), [font.medium]: require('./fonts/NationalPark_600SemiBold.ttf'), [font.bold]: require('./fonts/NationalPark_700Bold.ttf'), [font.heavy]: require('./fonts/NationalPark_800ExtraBold.ttf'),
};

export default function T4App(props: VariantProps) {
  const [ready, failed] = useFonts(files);
  if (!ready && !failed) return <View style={s.root} />;
  return <DemoProvider {...props}><Shell /></DemoProvider>;
}

function Shell() {
  const { state } = useDemo();
  const { tall } = useRoom();
  const insets = useSafeAreaInsets();
  const web = Platform.OS === 'web';
  const top = web ? (tall ? size.topTall : size.topShort) : insets.top;
  const bottom = web ? (tall ? size.bottomTall : size.bottomShort) : insets.bottom;
  const Screen = SCREENS[state.screen];
  return (
    <View testID="t4-root" style={[s.root, { paddingTop: top }]}>
      <StatusBar barStyle="dark-content" />
      <SheetHost bottom={bottom}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}><Screen key={state.screen} /></KeyboardAvoidingView>
        <LiveSign />
        <TabRidge bottom={bottom} />
      </SheetHost>
      {tall ? <SimulatedChrome /> : null}
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: c.day, overflow: 'hidden' }, fill: { flex: 1 } });
