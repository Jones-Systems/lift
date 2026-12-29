// Ten layouts for Community in one refined look. `?gallery=1&page=layouts-lc2&chrome=0&v=1` to `v=10` shows one of them, and
// `&state=<name>` opens a main state. Nothing here is sent or stored.
import { useFonts } from 'expo-font';
import { useMemo, type ComponentType } from 'react';
import { Platform, View } from 'react-native';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { useStore, type Facts } from './state';
import { fonts, open, paper, sage, size, stone, type Look } from './tokens';
import { FrameProvider, useCalm } from './ui';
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

export type Version = { title: string; look: Look; Page: ComponentType<{ state: string }>; states: readonly string[]; from?: Record<string, Partial<Facts>> };
const ASKED = 'Do you train in shoes or without them?', HELLO = { ruth: 'Good morning, Ruth. My knees are careful too. Which movements do you enjoy most?' };
export const versions: readonly Version[] = [
  { title: '1. One introduction at a time', look: paper, Page: V1, states: ['start', 'write', 'sent', 'privacy', 'report'], from: { sent: { said: HELLO } } },
  { title: '2. The week, page by page', look: paper, Page: V2, states: ['start', 'together', 'saturday', 'report'], from: { together: { together: ['wed'] } } },
  { title: '3. Movement above, notes below', look: paper, Page: V3, states: ['start', 'kept', 'workout', 'report'], from: { kept: { kept: ['ruth-lunge'] }, workout: { kept: ['ruth-lunge'] } } },
  { title: '4. Two of you, side by side', look: paper, Page: V4, states: ['start', 'together', 'answered', 'report'], from: { together: { together: ['wed'] }, answered: { asked: 'Five minutes, slowly.', answered: true } } },
  { title: '5. Ask, and answers gather above', look: paper, Page: V5, states: ['start', 'found', 'answered', 'help', 'privacy'], from: { answered: { asked: ASKED, answered: true } } },
  { title: '6. Everything on one page', look: paper, Page: V6, states: ['start', 'question', 'away', 'privacy'], from: { away: { away: 'One week' } } },
  { title: '7. A sentence you finish', look: paper, Page: V7, states: ['start', 'word', 'found', 'sent'], from: { sent: { said: HELLO } } },
  { title: '8. Introduction, on quiet green', look: sage, Page: V8, states: ['start', 'write', 'sent', 'privacy'], from: { sent: { said: HELLO } } },
  { title: '9. The week, in large lettering', look: open, Page: V9, states: ['start', 'together', 'saturday'], from: { together: { together: ['wed'] } } },
  { title: '10. Notes over the movement, in warm stone', look: stone, Page: V10, states: ['start', 'read', 'kept'], from: { kept: { kept: ['ruth-lunge'] } } },
];
const ask = (name: string) => { if (Platform.OS !== 'web' || typeof window === 'undefined') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

export function Lc2Layout({ v = 1, state = 'start', scale = 1, calm = false }: { v?: number; state?: string; scale?: number; calm?: boolean }) {
  const version = versions[v - 1] ?? versions[0], step = version.states.includes(state) ? state : 'start', store = useStore(version.from?.[step]), still = useCalm(calm);
  const frame = useMemo(() => ({ look: version.look, scale, calm: still, title: version.title, store }), [version, scale, still, store]);
  return <FrameProvider value={frame}><View testID={`layouts-lc2-${v}`} style={{ flex: 1, width: '100%', alignSelf: 'center', maxWidth: size.phone, maxHeight: size.phoneHigh, overflow: 'hidden', backgroundColor: version.look.page }}><version.Page state={step} /></View></FrameProvider>;
}
export function Lc2GalleryPage() {
  const [ready, failed] = useFonts(fonts), text = ask('text');
  const scale = text === 'ax2' || text === 'large' ? PREVIEW_TEXT_SCALE[text] : 1;
  if (!ready && !failed) return <View style={{ flex: 1, backgroundColor: paper.page }} />;
  return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: paper.page }}><Lc2Layout v={Number(ask('v')) || 1} state={ask('state') ?? 'start'} scale={scale} calm={ask('motion') === 'reduced'} /></View>;
}
