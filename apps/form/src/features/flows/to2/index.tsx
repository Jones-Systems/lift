// Your week, then today. The week is the main control: pick a day to see it below, move a workout by sliding it or with a
// button, and the rest of the week adjusts, with Undo. Sample data only; nothing is sent or kept.
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { Platform, View } from 'react-native';
import { TextScaleOverride, useAccessibilityPrefs } from '../../../variants/a/theme';
import { PREVIEW_TEXT_SCALE, type PreviewText } from '../../../gallery/GalleryPreview';
import { DayPanel } from './Day';
import { launch, reducer, screenName, type Action } from './model';
import { FlowContext, type Flow } from './parts';
import { S, s } from './tokens';
import { WeekHead } from './Week';
import { Workout } from './Workout';

const asked = (name: string): string | null => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try { return new URLSearchParams(window.location.search).get(name)?.trim().toLowerCase() ?? null; } catch { return null; }
};
function announce(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

export function FlowTo2({ state: initial }: { state?: string }) {
  const [state, dispatch] = useReducer(reducer, null, () => launch(initial ?? asked('state')));
  const [size, setSize] = useState<Flow['size']>({ width: S.maxWidth, height: S.tall }), prefs = useAccessibilityPrefs();
  const [motion] = useState(() => asked('motion')), reduceMotion = motion === 'reduced' || (motion !== 'full' && prefs.reduceMotion);
  const act = useCallback((action: Action) => dispatch(action), []), tall = size.height >= S.tall, screen = screenName(state);
  // After the gallery's own announcement of the page, so the last word is the screen.
  useEffect(() => { const id = setTimeout(() => announce(screen), 0); return () => clearTimeout(id); }, [screen]);
  const flow = useMemo<Flow>(() => ({ state, act, reduceMotion, size, insets: tall ? { top: S.insetTop, bottom: S.insetBottom } : { top: S.insetTopSmall, bottom: S.insetBottomSmall } }), [state, act, reduceMotion, size, tall]);
  return (
    <FlowContext.Provider value={flow}>
      <View testID="to2-root" style={s.root}>
        <View style={s.stage} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((was) => (was.width === width && was.height === height ? was : { width, height })); }}>
          {state.inWorkout && state.session ? <Workout /> : <><WeekHead /><DayPanel /></>}
        </View>
      </View>
    </FlowContext.Provider>
  );
}

/** The gallery page: `?gallery=1&page=flow-to2&chrome=0&state=<name>`, with `&text=ax2` or `&motion=reduced`. */
export function FlowTo2Page() {
  const [text] = useState(() => asked('text')), scale = text && text in PREVIEW_TEXT_SCALE && text !== 'standard' ? PREVIEW_TEXT_SCALE[text as PreviewText] : null;
  return <TextScaleOverride fontScale={scale}><FlowTo2 /></TextScaleOverride>;
}
