// Full-screen colour, refined: ten versions of one short path through a session. Opens at
// `?gallery=1&page=layouts-lg2&chrome=0&v=1` to `v=10`, and `&state=ready|work|rest|held|done` starts at a later moment.
import { useFonts } from 'expo-font';
import { useState, type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { palettes } from './palette';
import { asked, Session, useSession, type Room } from './session';
import { V1 } from './v1';
import { V2 } from './v2';
import { V3 } from './v3';
import { V4 } from './v4';
import { V5 } from './v5';
import { V6 } from './v6';
import { V7 } from './v7';
import { V8 } from './v8';
import { V9 } from './v9';
import { V10 } from './v10';
import { U } from './tokens';

export const VERSIONS: readonly { title: string; View: ComponentType }[] = [
  { title: '1. One sentence at a time', View: V1 },
  { title: '2. The person in a room of color', View: V2 },
  { title: '3. A level that rises and falls', View: V3 },
  { title: '4. The session as bands', View: V4 },
  { title: '5. A page with a colored spine', View: V5 },
  { title: '6. Taking turns on one phone', View: V6 },
  { title: '7. Sideways, across the room', View: V7 },
  { title: '8. The room, color on the floor', View: V8 },
  { title: '9. The number rides the horizon', View: V9 },
  { title: '10. Soft sheets in one green', View: V10 },
];

function Running({ room, title, View: Version }: { room: Room; title: string; View: ComponentType }) {
  const x = useSession(room, title);
  return <Session.Provider value={x}><Version /></Session.Provider>;
}

export function LayoutsLg2Page() {
  const [ready, failed] = useFonts({
    Newsreader300: require('./assets/Newsreader_300Light.ttf'), Newsreader400: require('./assets/Newsreader_400Regular.ttf'), Newsreader500: require('./assets/Newsreader_500Medium.ttf'),
    Newsreader300Italic: require('./assets/Newsreader_300Light_Italic.ttf'), Newsreader400Italic: require('./assets/Newsreader_400Regular_Italic.ttf'),
  });
  const [room, setRoom] = useState<Room | null>(null), at = Math.min(VERSIONS.length, Math.max(1, Number(asked('v')) || 1)) - 1;
  return (
    <View style={s.stage}>
      <View testID="layouts-lg2" style={s.app} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (w && h && (w !== room?.w || h !== room?.h)) setRoom({ w, h }); }}>
        {room && (ready || failed) ? <Running key={at} room={room} {...VERSIONS[at]} /> : null}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palettes.full.today.bg },
  app: { flex: 1, width: U.part100, maxWidth: U.u960, maxHeight: U.u960, overflow: 'hidden' },
});
