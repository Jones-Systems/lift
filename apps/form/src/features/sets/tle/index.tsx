// Log something you did elsewhere: ten takes on one feature. `&v=1` to `&v=10` picks one, `&state=` opens it further along.
// Everything is invented and kept in memory. Nothing is sent or saved.
import { useFonts } from 'expo-font';
import { useMemo, useState, type ComponentType } from 'react';
import { View } from 'react-native';
import { framedGalleryPage } from '../../../gallery/FramedGalleryPage';
import { back, fill, Skin, WEB } from './kit';
import { palette, type SkinId } from './tokens';
import V1 from './v1';
import V2 from './v2';
import V3 from './v3';
import V4 from './v4';
import V5 from './v5';
import V6 from './v6';
import V7 from './v7';
import V8 from './v8';
import V9 from './v9';
import V10 from './v10';

const VERSIONS: readonly { title: string; skin: SkinId; Take: ComponentType<{ state: string }> }[] = [
  { title: '1. Standard: one sentence', skin: 'standard', Take: V1 },
  { title: '2. Standard: two taps, before or after', skin: 'standard', Take: V2 },
  { title: '3. Standard: Coach asks before the workout', skin: 'standard', Take: V3 },
  { title: '4. Standard: a place on the week', skin: 'standard', Take: V4 },
  { title: '5. Refined: point at your body', skin: 'refined', Take: V5 },
  { title: '6. Refined: a page a day', skin: 'refined', Take: V6 },
  { title: '7. Refined: what you always do', skin: 'refined', Take: V7 },
  { title: '8. Clinical: sort what arrived', skin: 'clinical', Take: V8 },
  { title: '9. Clinical: see the effect first', skin: 'clinical', Take: V9 },
  { title: '10. Clinical: count it toward a workout', skin: 'clinical', Take: V10 },
];
const asked = (name: string): string => { try { return WEB ? new URLSearchParams(window.location.search).get(name) ?? '' : ''; } catch { return ''; } };

function TenTakes() {
  const [pick] = useState(() => ({ v: Math.min(VERSIONS.length, Math.max(1, Number(asked('v')) || 1)), state: asked('state') || 'start' }));
  const [ready, failed] = useFonts({ TleNewsreader400: require('./assets/Newsreader400.ttf'), TleNewsreader500: require('./assets/Newsreader500.ttf') });
  const { title, skin, Take } = VERSIONS[pick.v - 1], value = useMemo(() => ({ id: skin, title }), [skin, title]);
  return <Skin.Provider value={value}><View testID={`set-tle-${pick.v}`} style={[fill, back(palette[skin].paper)]}>{ready || failed ? <Take state={pick.state} /> : null}</View></Skin.Provider>;
}

export const SetTleGallery = framedGalleryPage({
  id: 'set-tle', title: 'Log something you did elsewhere', subtitle: 'Ten takes on one feature · invented data', captionLead: 'Ten takes', Page: TenTakes,
  limits: 'Invented activities and plan, kept in memory. Nothing is read from Apple Health here.',
});
