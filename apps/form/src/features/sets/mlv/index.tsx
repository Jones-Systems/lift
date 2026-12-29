// Free, trial and member, day to day: ten takes on one feature. `v` picks the version and `state` the moment it opens on.
// Everything is invented and kept in memory: nothing is bought, sent or saved.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useFonts } from 'expo-font';
import { framedGalleryPage } from '../../../gallery/FramedGalleryPage';
import { ApplePage, KeptContext, Locked, ScreenContext, SkinContext, type Opens, type Said, type VersionProps } from './kit';
import { isMoment, lifeAt, newLife, reduce, type Action, type Life, type Moment } from './model';
import { skins, u, type SkinId } from './tokens';
import * as v1 from './V1Coach';
import * as v2 from './V2Days';
import * as v3 from './V3Places';
import * as v4 from './V4Helpers';
import * as v5 from './V5Letters';
import * as v6 from './V6List';
import * as v7 from './V7Year';
import * as v8 from './V8Blocks';
import * as v9 from './V9Status';
import * as v10 from './V10Both';

export type Version = { title: string; skin: SkinId; /** How membership is sold here, when it isn't monthly or yearly. */ deal?: Partial<Life>; notice: (l: Life) => Said | null; /** The gift moment, when this version has one. */ gift?: (l: Life) => Life; Screen: ComponentType<VersionProps> };
export const VERSIONS: readonly Version[] = [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10].map((m) => m.version);

const WEB = Platform.OS === 'web' && typeof window !== 'undefined';
function asked(): { v: number; moment: Moment | null } {
  try {
    const q = new URLSearchParams(WEB ? window.location.search : ''), v = Number(q.get('v') ?? 1), state = q.get('state') ?? '';
    return { v: Number.isInteger(v) && v >= 1 && v <= VERSIONS.length ? v : 1, moment: isMoment(state) ? state : null };
  } catch { return { v: 1, moment: null }; }
}

export function SetMlv({ v: given, moment: givenMoment }: { v?: number; moment?: Moment | null }) {
  const [{ v, moment }] = useState(() => ({ ...asked(), ...(given ? { v: given, moment: givenMoment ?? null } : null) }));
  const version = VERSIONS[v - 1], { Screen } = version, skin = skins[version.skin];
  const [fonts] = useFonts({ MlvNewsreader400: require('./assets/Newsreader400.ttf'), MlvNewsreader500: require('./assets/Newsreader500.ttf') });
  const [life, dispatch] = useReducer(reduce, null, () => { const l = lifeAt(moment ?? 'free', newLife(version.deal)); return moment === 'gift' && version.gift ? version.gift(l) : l; });
  const [opens, setOpens] = useState<Opens>(moment && moment !== 'free' ? moment : 'home'), [visit, setVisit] = useState(0), kept = useRef(new Map<string, unknown>());
  const send = useCallback((a: Action) => { if (a.do === 'open') { setOpens(a.notice ? 'notice' : 'home'); setVisit((n) => n + 1); } dispatch(a); }, []);
  // The gallery announces the page's own title when it mounts; this comes just after, so the version's title stands.
  const tell = useCallback(() => { if (WEB && window.parent) setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: version.title }, '*'), 0); }, [version.title]);
  useEffect(tell, [tell, life.locked, life.apple]);
  const said = useMemo(() => (life.locked ? version.notice(life) : null), [life, version]);
  if (!fonts) return <View style={[s.fill, { backgroundColor: skin.paper }]} />;
  return (
    <SkinContext.Provider value={skin}>
      <KeptContext.Provider value={kept.current}>
        <ScreenContext.Provider value={tell}>
          <View testID="set-mlv" style={[s.stage, { backgroundColor: skin.quiet }]}>
            <View style={[s.phone, { backgroundColor: skin.paper }]}>
              {life.locked ? <Locked life={life} send={send} said={said} /> : <Screen key={visit} life={life} send={send} opens={opens} />}
              <ApplePage life={life} send={send} />
            </View>
          </View>
        </ScreenContext.Provider>
      </KeptContext.Provider>
    </SkinContext.Provider>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 }, stage: { flex: 1, alignItems: 'center' }, phone: { flex: 1, width: '100%', maxWidth: u[440], overflow: 'hidden' } });

export const SetMlvGallery = framedGalleryPage({
  id: 'set-mlv', title: 'Free, trial and member', subtitle: 'Ten takes on what membership is like day to day · invented prices',
  captionLead: 'Free, trial and member', Page: SetMlv, limits: 'Invented person, days and prices, kept in memory. Apple’s pages are stand-ins. This page does not prove StoreKit, notifications or real renewal.',
});
