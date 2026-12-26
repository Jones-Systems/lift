// Quiet Editorial (T1): a small, sunlit magazine about moving. The app underneath is in ../lab.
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
  Newsreader400: require('./assets/Newsreader_400Regular.ttf'),
  Newsreader400Italic: require('./assets/Newsreader_400Regular_Italic.ttf'),
  Newsreader500: require('./assets/Newsreader_500Medium.ttf'),
  Newsreader600: require('./assets/Newsreader_600SemiBold.ttf'),
};
const SCREENS = { today: Today, plan: Plan, workout: Workout, coach: Coach, progress: Progress, history: History } as const;

export default function QuietEditorial(props: VariantProps) {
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
    <View style={[shell.root, { paddingTop: top }]} testID="t1-root">
      <StatusBar barStyle="dark-content" />
      <View style={shell.fill}>{finished ? <Finish entry={finished} /> : <Screen key={screen} />}</View>
      {immersed ? null : <TabBar />}
      <Notice />
      <SheetHost skin={sheetSkin} />
      <DeviceChrome ink={c.ink} />
    </View>
  );
}
