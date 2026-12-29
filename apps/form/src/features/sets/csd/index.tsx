// "Simple or detailed" (CSD): ten ways to choose how much Form shows, in one gallery page.
// ?gallery=1&page=set-csd&chrome=0&v=1 … v=10, with &state=start|today|set|progress|new|back and the gallery's own
// &text=ax2|large and &motion=reduced. Everything is sample data held in memory; nothing is sent or stored.
import { useFonts } from 'expo-font';
import { useEffect, useMemo, type ComponentType } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { UIProvider } from './kit';
import { isState, VERSIONS, type StateName } from './model';
import { looks, phone, type LookId } from './tokens';
import V1 from './V1';
import V2 from './V2';
import V3 from './V3';
import V4 from './V4';
import V5 from './V5';
import V6 from './V6';
import V7 from './V7';
import V8 from './V8';
import V9 from './V9';
import V10 from './V10';

const TAKES: readonly ComponentType<{ state: StateName }>[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
const lookOf = (v: number): LookId => (v <= 4 ? 'standard' : v <= 7 ? 'refined' : 'clinical');
const SCALES: Record<string, number> = { ax2: 1.94, large: 2.35 };

function address(): URLSearchParams {
  try { return new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''); } catch { return new URLSearchParams(''); }
}
/** Which take and which state an address asks for. Anything unknown opens take 1 at its start. */
export function readAddress(query: URLSearchParams): { v: number; state: StateName; scale: number | null; calm: boolean | null } {
  const v = Number(query.get('v')), state = query.get('state'), motion = query.get('motion');
  return { v: Number.isInteger(v) && v >= 1 && v <= TAKES.length ? v : 1, state: isState(state) ? state : 'start', scale: SCALES[query.get('text') ?? ''] ?? null, calm: motion === 'reduced' ? true : motion === 'full' ? false : null };
}
function announce(screen: string) {
  if (Platform.OS === 'web' && window.parent && window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

export function SetCsdPage({ v: forced, state: from }: { v?: number; state?: StateName }) {
  const asked = useMemo(() => readAddress(address()), []), v = forced ?? asked.v, reduced = useReduceMotion(), { fontScale } = useWindowDimensions();
  const [ready, failed] = useFonts({ Newsreader500: require('./assets/Newsreader500.ttf'), Newsreader400: require('./assets/Newsreader400.ttf') });
  const Take = TAKES[v - 1], look = lookOf(v);
  // The gallery shell names the page after it mounts, so the version's own name goes out just after that.
  useEffect(() => {
    const say = () => announce(VERSIONS[v - 1]), timer = setTimeout(say, 60);
    if (Platform.OS !== 'web') return () => clearTimeout(timer);
    const onTap = () => { setTimeout(say, 60); };
    window.addEventListener('click', onTap);
    return () => { clearTimeout(timer); window.removeEventListener('click', onTap); };
  }, [v]);
  if (!ready && !failed) return <View style={{ flex: 1, backgroundColor: looks[look].paper }} />;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: looks[look].quiet }}>
      <View testID={`set-csd-v${v}`} style={{ flex: 1, width: '100%', maxWidth: phone.widest, maxHeight: phone.tallest }}>
        <UIProvider look={look} scale={asked.scale ?? (Platform.OS === 'web' ? 1 : fontScale)} calm={asked.calm ?? reduced}><Take key={v} state={from ?? asked.state} /></UIProvider>
      </View>
    </View>
  );
}
