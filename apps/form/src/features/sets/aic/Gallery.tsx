// "Saying yes or no to AI and to photos": ten takes on one feature. Opens at ?gallery=1&page=set-aic&chrome=0&v=1 to v=10, with
// &state=<name> for the main states, &text=ax2 for large text and &motion=reduced for less motion. Only the app shows.
import { useFonts } from 'expo-font';
import { useEffect, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { useReduceMotion } from '../../shared/motionProvider';
import { EnvProvider, TitleProvider, type Env } from './kit';
import { fonts, k, skins, type StyleId } from './tokens';
import { V1 } from './V1';
import { V2 } from './V2';
import { V3 } from './V3';
import { V4 } from './V4';
import { V5 } from './V5';
import { V6 } from './V6';
import { V7 } from './V7';
import { V8 } from './V8';
import { V9 } from './V9';
import { V10 } from './V10';

export type Take = Readonly<{ title: string; style: StyleId; Take: ComponentType<{ start: string }>; states: readonly string[] }>;
export const TAKES: readonly Take[] = [
  { title: '1. Standard: read it before it goes', style: 'standard', Take: V1, states: ['start', 'preview', 'offline', 'later'] },
  { title: '2. Standard: choose who you’re writing to', style: 'standard', Take: V2, states: ['start', 'choose', 'ask', 'ready', 'talking', 'offline', 'later'] },
  { title: '3. Standard: the guide answers first', style: 'standard', Take: V3, states: ['start', 'asked', 'offer', 'answer', 'no', 'nothing', 'later'] },
  { title: '4. Standard: Coach gets a copy', style: 'standard', Take: V4, states: ['start', 'copy', 'noface', 'answer', 'later'] },
  { title: '5. Refined: a paragraph you can edit', style: 'refined', Take: V5, states: ['start', 'ask', 'mixed', 'purpose', 'unsaved', 'later'] },
  { title: '6. Refined: a statement of what left', style: 'refined', Take: V6, states: ['start', 'waiting', 'december', 'entry', 'empty', 'later'] },
  { title: '7. Refined: see for yourself', style: 'refined', Take: V7, states: ['start', 'off', 'result', 'needs', 'end', 'front', 'later'] },
  { title: '8. Clinical: held until you release it', style: 'clinical', Take: V8, states: ['start', 'speech', 'listening', 'done', 'release', 'leaving', 'offline', 'later'] },
  { title: '9. Clinical: a yes that ends', style: 'clinical', Take: V9, states: ['start', 'ask', 'passes', 'edit', 'ended', 'purpose', 'later'] },
  { title: '10. Clinical: see both before you choose', style: 'clinical', Take: V10, states: ['start', 'ai', 'none', 'yes', 'month'] },
];

type Asked = { v: number; state: string; text: keyof typeof PREVIEW_TEXT_SCALE; motion: string };
export function readAddress(search: string): Asked {
  const q = new URLSearchParams(search), v = Number(q.get('v')), text = q.get('text');
  return { v: Number.isInteger(v) && v >= 1 && v <= TAKES.length ? v : 1, state: q.get('state') ?? 'start', text: text === 'ax2' || text === 'large' ? text : 'standard', motion: q.get('motion') ?? 'system' };
}
const address = () => readAddress(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : '');

export function AicGallery() {
  const [asked, setAsked] = useState(address), window_ = useWindowDimensions(), [ready] = useFonts(fonts), system = useReduceMotion();
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const again = () => setAsked(address()); window.addEventListener('popstate', again); return () => window.removeEventListener('popstate', again);
  }, []);
  const take = TAKES[asked.v - 1], tall = window_.height >= k.tall, width = Math.min(window_.width, k.widest);
  const env: Env = {
    style: take.style, skin: skins[take.style], scale: asked.text === 'standard' ? 1 : PREVIEW_TEXT_SCALE[asked.text], calm: asked.motion === 'reduced' || (asked.motion !== 'full' && system),
    width, height: window_.height, top: tall ? k.safeTop : k.safeTopLow, bottom: tall ? k.safeBottom : k.safeBottomLow,
  };
  if (!ready) return <View style={[g.fill, { backgroundColor: env.skin.paper }]} />;
  return (
    <View style={[g.fill, { backgroundColor: env.skin.paper }]} testID="set-aic">
      <EnvProvider value={env}><TitleProvider value={take.title}>
        <View style={[g.phone, { maxWidth: k.widest }]}><take.Take key={`${asked.v}${asked.state}`} start={take.states.includes(asked.state) ? asked.state : 'start'} /></View>
      </TitleProvider></EnvProvider>
    </View>
  );
}
const g = StyleSheet.create({ fill: { flex: 1 }, phone: { flex: 1, width: '100%', alignSelf: 'center' } });
