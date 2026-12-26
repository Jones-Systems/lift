// Theme T3, Humanist Studio: the whole app shell for this theme.
import { useFonts } from 'expo-font';
import { KeyboardAvoidingView, Platform, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { VariantProps } from '../../types';
import { DemoProvider, useDemo, useRoom } from '../t3t4-core/app';
import { ClearChrome } from '../t3t4-core/chrome';
import { Coach } from './Coach';
import { History } from './History';
import { Plan } from './Plan';
import { Progress } from './Progress';
import { LiveStrip, SheetHost, TabStrip } from './stage';
import { Today } from './Today';
import { c, font, size } from './tokens';
import { Workout } from './Workout';

const SCREENS = { today: Today, plan: Plan, workout: Workout, coach: Coach, progress: Progress, history: History } as const;
const files = {
  [font.display]: require('./fonts/Alegreya_800ExtraBold.ttf'), [font.title]: require('./fonts/Alegreya_700Bold.ttf'), [font.italic]: require('./fonts/Alegreya_500Medium_Italic.ttf'),
  [font.body]: require('./fonts/AlegreyaSans_500Medium.ttf'), [font.strong]: require('./fonts/AlegreyaSans_700Bold.ttf'), [font.heavy]: require('./fonts/AlegreyaSans_800ExtraBold.ttf'),
};

export default function T3App(props: VariantProps) {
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
    <View testID="t3-root" style={[s.root, { paddingTop: top }]}>
      <StatusBar barStyle="dark-content" />
      <SheetHost bottom={bottom}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}><Screen key={state.screen} /></KeyboardAvoidingView>
        <LiveStrip />
        <TabStrip bottom={bottom} />
      </SheetHost>
      {tall ? <ClearChrome ink={c.ink} home={c.ink} /> : null}
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: c.table, overflow: 'hidden' }, fill: { flex: 1 } });
