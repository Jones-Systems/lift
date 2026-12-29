// The live 3D body on web. It stays while the screens change over it. A picture of the same body stands in until it has loaded, or
// for good where the browser cannot draw 3D.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BodyEngine, loadFigure } from './engine';
import { LOOKS } from './looks';
import type { BodyStageProps } from './stageProps';
import { Stills } from './Stills';

export { FIGURE_CREDIT } from './credit';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** `3d=0` in the address shows the stage as a browser without WebGL sees it. */
const asked = (name: string): string | null => { try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

export function BodyStage(props: BodyStageProps) {
  const { look, label, testID, onLive } = props, box = useRef<View | null>(null), engine = useRef<BodyEngine | null>(null), latest = useRef(props); latest.current = props;
  const [state, setState] = useState<'loading' | 'live' | 'none'>(() => (asked('3d') === '0' ? 'none' : 'loading'));
  useEffect(() => {
    if (state === 'none') return undefined;
    let gone = false, body: BodyEngine | null = null;
    loadFigure(FIGURE).then(({ figure, cast }) => {
      if (gone || !box.current) return;
      body = new BodyEngine(box.current as unknown as HTMLElement, figure, cast, latest.current, {
        onPick: (pick) => latest.current.onPick?.(pick), onTurn: () => latest.current.onTurn?.(), onLive: () => { if (!gone) setState('live'); },
      });
      engine.current = body; (window as unknown as { formBody18?: BodyEngine }).formBody18 = body;
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; engine.current = null; body?.dispose(); };
    // The body is made once for each mounted stage. Later changes go through `set`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { engine.current?.set(props); });
  useEffect(() => { if (state !== 'loading') onLive?.(state === 'live'); }, [state, onLive]);
  if (state === 'none') return <Stills {...props} />;
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: LOOKS[look].edge }]}>
      {state === 'loading' ? <Stills {...props} label="" testID={undefined} /> : null}
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
