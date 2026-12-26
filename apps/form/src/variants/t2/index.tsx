// Performance Lab (T2): a warm studio at night, with a light that follows you. The app underneath is in ../lab.
import { useEffect } from 'react';
import { StatusBar, View } from 'react-native';
import { useFonts } from 'expo-font';
import type { VariantProps } from '../../types';
import { AppProvider, useApp } from '../lab/app';
import { DeviceChrome, DeviceProvider, useDevice } from '../lab/device';
import { SheetHost } from '../lab/sheet';
import { Coach } from './coach';
import { sheetSkin } from './kit';
import { Finish } from './finish';
import { History } from './history';
import { Notice, TabBar } from './nav';
import { Plan } from './plan';
import { Progress } from './progress';
import { shell } from './shell.tokens';
import { Today } from './today';
import { c } from './tokens';
import { Workout } from './workout';

const fonts = {
  Lexend400: require('./assets/Lexend_400Regular.ttf'),
  Lexend500: require('./assets/Lexend_500Medium.ttf'),
  Lexend600: require('./assets/Lexend_600SemiBold.ttf'),
  Lexend700: require('./assets/Lexend_700Bold.ttf'),
};
const SCREENS = { today: Today, plan: Plan, workout: Workout, coach: Coach, progress: Progress, history: History } as const;

export default function PerformanceLab(props: VariantProps) {
  const [ready, error] = useFonts(fonts);
  // A failed font never blanks the app: the system face takes over.
  if (!ready && !error) return <View style={shell.root} />;
  return <AppProvider {...props}><DeviceProvider><Shell /></DeviceProvider></AppProvider>;
}

function Shell() {
  const { state, closeSheet } = useApp();
  const { top } = useDevice();
  const { screen, session, finished } = state;
  const Screen = SCREENS[screen];
  // A sheet belongs to the screen that opened it.
  useEffect(() => closeSheet(), [screen, finished, closeSheet]);
  // Training takes the whole screen; its own bar leads back to Today with the workout still running.
  const immersed = finished !== null || (screen === 'workout' && session !== null);
  return (
    <View style={[shell.root, { paddingTop: top }]} testID="t2-root">
      <StatusBar barStyle="light-content" />
      <View style={shell.fill}>{finished ? <Finish entry={finished} /> : <Screen key={screen} />}</View>
      {immersed ? null : <TabBar />}
      <Notice />
      <SheetHost skin={sheetSkin} />
      <DeviceChrome ink={c.ink} />
    </View>
  );
}
