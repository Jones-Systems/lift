// A small crew: one working flow for comparing community ideas. Opens on the gallery page `flow-cm1`; `&state=` picks where.
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Animated, Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { parseShellParams } from '../../../gallery/GalleryChrome';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { useTextScale } from '../../../variants/a/theme';
import { useReduceMotion } from '../../shared/motionProvider';
import { launch, reducer, SCREEN_NAMES, type Action, type State } from './model';
import { Crew, GoQuiet, Invite, Leave, Left, See, Start } from './Pages';
import { c, makeStyles, ms, size } from './tokens';
import { Appear, LookContext } from './ui';
import { Week } from './Week';

const IS_WEB = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.location;
const query = () => (IS_WEB ? window.location.search : '');

function screenName(state: State): string {
  if (state.route !== 'week') return SCREEN_NAMES[state.route];
  return state.quiet ? 'This week, quiet' : SCREEN_NAMES.week;
}

export function FlowCm1() {
  const [state, send] = useReducer(reducer, new URLSearchParams(query()).get('state'), launch);
  const reduce = useReduceMotion(), insets = useSafeAreaInsets(), { height } = useWindowDimensions(), text = useTextScale();
  const chosen = IS_WEB ? parseShellParams(query()).text : 'standard';
  const scale = chosen === 'standard' ? text.fontScale : PREVIEW_TEXT_SCALE[chosen], short = height < size.short;
  const deep = state.route === 'invite', quiet = !deep && state.route !== 'gone' && (state.quiet !== null || state.route === 'quiet' || state.route === 'leave');
  const s = useMemo(() => makeStyles(scale, short), [scale, short]);
  const look = useMemo(() => ({ s, reduce, quiet, big: scale >= size.bigText }), [s, reduce, quiet, scale]);

  // The whole screen carries the change: deep green for an invitation, a quieter light while you are away.
  const shade = deep ? c.deep : quiet ? c.quietPage : c.paper;
  const arrive = useRef(new Animated.Value(1)).current, before = useRef<string>(shade), [under, setUnder] = useState<string>(shade);
  useLayoutEffect(() => {
    if (before.current === shade) return;
    setUnder(reduce ? shade : before.current);
    before.current = shade;
    if (reduce) return;
    arrive.setValue(0);
    const run = Animated.timing(arrive, { toValue: 1, duration: ms.page, useNativeDriver: false });
    run.start();
    return () => { run.stop(); arrive.setValue(1); };
  }, [arrive, reduce, shade]);

  const shown = screenName(state);
  useEffect(() => {
    if (!IS_WEB) return;
    // After the gallery has announced the page itself, so the screen's own name is the one that stays.
    const timer = setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: shown }, '*'), 0);
    return () => clearTimeout(timer);
  }, [shown]);

  return (
    <LookContext.Provider value={look}>
      <View testID="flow-cm1" style={[s.fill, { backgroundColor: under }]}>
        <Animated.View pointerEvents="none" style={[s.under, { backgroundColor: shade, opacity: arrive }]} />
        <View style={[s.app, { paddingTop: Math.max(insets.top, size.top), paddingBottom: insets.bottom }]}>
          <Appear key={state.route} style={s.fill}><Screen state={state} send={send} /></Appear>
        </View>
      </View>
    </LookContext.Provider>
  );
}

function Screen({ state, send }: { state: State; send: (action: Action) => void }) {
  switch (state.route) {
    case 'invite': return <Invite state={state} send={send} />;
    case 'choose': return <See joining state={state} send={send} />;
    case 'see': return <See joining={false} state={state} send={send} />;
    case 'quiet': return <GoQuiet state={state} send={send} />;
    case 'crew': return <Crew state={state} send={send} />;
    case 'leave': return <Leave state={state} send={send} />;
    case 'gone': return <Left state={state} send={send} />;
    case 'start': return <Start state={state} send={send} />;
    case 'week': return <Week state={state} send={send} />;
  }
}
