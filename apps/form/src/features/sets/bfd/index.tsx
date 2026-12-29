// Food and protein, ten takes. Opens on the gallery page `set-bfd`; `&v=1` to `&v=10` picks the take and `&state=` where it starts.
import { useCallback, useMemo, type ComponentType } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { parseShellParams } from '../../../gallery/GalleryChrome';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { useTextScale } from '../../../variants/a/theme';
import { useReduceMotion } from '../../shared/motionProvider';
import { LookContext, type Look } from './kit';
import { box, face, paletteOf, size, type SkinId } from './tokens';
import { Note } from './v01';
import { Usuals } from './v02';
import { Halves } from './v03';
import { Shop } from './v04';
import { Breakfast } from './v05';
import { Tomorrow } from './v06';
import { Menu } from './v07';
import { Range } from './v08';
import { Snap } from './v09';
import { Sitting } from './v10';

export type TakeProps = Readonly<{ start: string | null }>;
export const TAKES: readonly Readonly<{ title: string; skin: SkinId; Take: ComponentType<TakeProps> }>[] = [
  { title: '1. Standard: a sentence you write', skin: 'standard', Take: Note },
  { title: '2. Standard: your usual meals, one tap', skin: 'standard', Take: Usuals },
  { title: '3. Standard: half now, the rest later', skin: 'standard', Take: Halves },
  { title: '4. Standard: the week, sorted at the shop', skin: 'standard', Take: Shop },
  { title: '5. Refined: breakfast, and nothing else', skin: 'refined', Take: Breakfast },
  { title: '6. Refined: tomorrow, around your training', skin: 'refined', Take: Tomorrow },
  { title: '7. Refined: before you order', skin: 'refined', Take: Menu },
  { title: '8. Clinical: the day as a range', skin: 'clinical', Take: Range },
  { title: '9. Clinical: snap now, sort later', skin: 'clinical', Take: Snap },
  { title: '10. Clinical: one sitting a week', skin: 'clinical', Take: Sitting },
];

const IS_WEB = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.location;
const newsreader = { [face.newsreader]: require('./fonts/Newsreader500.ttf') };

export function SetBfd({ take, start }: { take?: number; start?: string }) {
  const query = useMemo(() => new URLSearchParams(IS_WEB ? window.location.search : ''), []);
  const [fonts] = useFonts(newsreader), reduce = useReduceMotion(), insets = useSafeAreaInsets(), { height } = useWindowDimensions(), text = useTextScale();
  const asked = take ?? Number(query.get('v') ?? 1), at = Number.isInteger(asked) && asked >= 1 && asked <= TAKES.length ? asked - 1 : 0, { title, skin, Take } = TAKES[at];
  const chosen = IS_WEB ? parseShellParams(window.location.search).text : 'standard', scale = chosen === 'standard' ? text.fontScale : PREVIEW_TEXT_SCALE[chosen];
  // After the gallery has announced the page itself, so the take's own title is the one that stays.
  const announce = useCallback(() => { if (IS_WEB) setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); }, [title]);
  const look = useMemo<Look>(() => ({ skin, c: paletteOf(skin), scale, big: scale >= size.bigText, short: height < size.short, reduce, announce }), [skin, scale, height, reduce, announce]);
  const c = look.c;
  return (
    <LookContext.Provider value={look}>
      <View testID="set-bfd" style={[box(c, 'f1 bg:page'), { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={[box(c, 'f1 full selfmid'), { maxWidth: size.maxWidth }]}>{fonts || skin !== 'refined' ? <Take key={at} start={start ?? query.get('state')} /> : null}</View>
      </View>
    </LookContext.Provider>
  );
}
