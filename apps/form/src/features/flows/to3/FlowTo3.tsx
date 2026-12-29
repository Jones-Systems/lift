// The next best thing: one suggestion for today with its reason, two honest alternatives, and "Not this".
// A gallery page with invented data: `?gallery=1&page=flow-to3&chrome=0`, with `&state=<name>` for each main state.
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PreviewCommonChips, PreviewPage, PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, usePreviewParams, type PreviewBaseParams, type PreviewDevice } from '../../../gallery/GalleryPreview';
import { useAccessibilityPrefs } from '../../../variants/a/theme';
import { describeMove, type MoveId } from '../../../variants/d/moves';
import { nextItem, offered, opening, reduce, resuming, type State } from './flow';
import { Arrive, LinkText, Look, T, useBig } from './parts';
import { Person } from './Person';
import { Done, Rest, Today, Workout } from './steps';
import { person, s, size, tones } from './to3tokens';

const asked = (): string => { try { return Platform.OS === 'web' ? new URLSearchParams(window.location.search).get('state') ?? '' : ''; } catch { return ''; } };
function screenName(state: State): string {
  if (state.screen !== 'today') return { workout: 'Workout', done: 'Done', rest: 'Resting' }[state.screen];
  if (state.ask !== 'closed') return state.ask === 'why' ? 'Not this: why' : 'Not this: where';
  return !offered(state) ? 'Today: a day off' : resuming(state) ? 'Today: unfinished' : 'Today: suggestion';
}

export function Flow({ start = asked(), reduceMotion }: { start?: string; reduceMotion?: boolean }) {
  const [state, act] = useReducer(reduce, start, opening), prefs = useAccessibilityPrefs(), still = reduceMotion ?? prefs.reduceMotion;
  const view = useWindowDimensions(), insets = useSafeAreaInsets(), short = view.height < size.short, big = useBig();
  const [box, setBox] = useState(0), [head, setHead] = useState(0), [panel, setPanel] = useState(0), [play, setPlay] = useState(0), [alone, setAlone] = useState(false), onNone = useCallback(() => setAlone(true), []);
  const { screen, session } = state, plan = screen === 'today' ? offered(state) : null;
  const now = screen === 'workout' && session ? session.items[session.at] : plan ? nextItem(plan.items) : undefined;
  // With nobody to show, the last movement stays loaded behind the words.
  const [shown, setShown] = useState<{ move: MoveId; bare: boolean }>({ move: 'back-squat', bare: false }), move = now?.move ?? shown.move, bare = now ? !now.weight : shown.bare;
  useEffect(() => { setShown({ move, bare }); }, [move, bare]);
  const toneId = screen === 'workout' || screen === 'done' ? 'light' : 'deep', tone = tones[toneId], hidden = !now || (box > 0 && box - head - panel < person.least);
  const top = short ? size.topShort : insets.top || size.topShort, foot = short ? size.footShort : Math.max(insets.bottom, size.footShort);
  const name = screenName(state), look = useMemo(() => ({ tone, still }), [tone, still]);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    // After the gallery has announced the page itself.
    const id = setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: name }, '*'), 0);
    return () => clearTimeout(id);
  }, [name]);
  const step = { state, act }, words = screen === 'today' ? `${state.ask}:${plan?.title}:${plan?.reason}` : screen;
  return (
    <Look.Provider value={look}>
      <View testID="to3" style={[s.root, { backgroundColor: tone.bg }]} onLayout={(e) => setBox(e.nativeEvent.layout.height)}>
        <Person move={move} bare={bare} tone={toneId} top={head} bottom={panel} hidden={hidden} play={play} reduceMotion={still} label={describeMove(move)} onNone={onNone} />
        <View onLayout={(e) => setHead(e.nativeEvent.layout.height)} style={[s.header, { paddingTop: top }]}>
          {screen === 'workout' ? <LinkText testID="to3-leave" icon="chevron-left" label="Today" onPress={() => act({ type: 'leave' })} /> : <View style={s.link}><T as="strong">Today</T></View>}
          {screen === 'workout' ? <LinkText testID="to3-skip" label="Skip this one" onPress={() => act({ type: 'skip' })} /> : big ? null : <T as="small" soft>Tuesday, December 29</T>}
        </View>
        <ScrollView key={screen} style={s.fill} contentContainerStyle={[s.scroll, (!now || (alone && screen !== 'workout')) && s.middle]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View onLayout={(e) => setPanel(e.nativeEvent.layout.height)} style={[s.panel, { paddingBottom: foot }]}>
            <Arrive on={words}>
              {screen === 'today' ? <Today {...step} /> : screen === 'workout' ? <Workout {...step} onShow={hidden || alone ? null : () => setPlay((n) => n + 1)} /> : screen === 'done' ? <Done {...step} /> : <Rest {...step} />}
            </Arrive>
          </View>
        </ScrollView>
      </View>
    </Look.Provider>
  );
}

const DEFAULTS: PreviewBaseParams = { text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof PreviewBaseParams]: readonly string[] } = {
  text: PREVIEW_TEXT_OPTIONS.map((o) => o.value), motion: PREVIEW_MOTION_OPTIONS.map((o) => o.value), device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'],
};
export function FlowTo3Page() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
  return (
    <PreviewPage id="flow-to3" title="The next best thing" subtitle="One suggestion for today, why, and what else would do" params={params} captionLead="The next best thing"
      limits="Invented workouts and dates. Nothing is saved or sent." controls={<PreviewCommonChips params={params} onChange={setParams} testIDPrefix="flow-to3-gallery" />}>
      <Flow reduceMotion={params.motion === 'system' ? undefined : params.motion === 'reduced'} />
    </PreviewPage>
  );
}
