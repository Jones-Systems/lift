// "Flip it over": doing a set with a panel that has the movement on one side and the cues on the other.
// Opened at `?gallery=1&page=flow-wk2&chrome=0`, with `&state=<name>` for one state (see stateNamed in model.ts),
// `&text=large` for larger text and `&motion=reduced` for no movement that isn't asked for. Sample data only.
import { useEffect, useMemo, useReducer, useState } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { DoneScreen, ListScreen } from './Around';
import { reducer, screenName, stateNamed } from './model';
import { SetScreen } from './SetScreen';
import { s } from './styles.tokens';
import { insets, textScale } from './tokens';
import { RoomContext } from './ui';

const asked = (name: string): string | null => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

export function FlowWk2({ initial }: { initial?: string }) {
  const { width, height } = useWindowDimensions(), system = useReduceMotion(), motion = asked('motion');
  const calm = motion === 'reduced' || (motion !== 'full' && system), scale = asked('text') === 'large' ? textScale : 1;
  const [st, act] = useReducer(reducer, null, () => stateNamed(initial ?? asked('state'), Date.now()));
  const [now, setNow] = useState(() => Date.now()), counting = st.restUntil !== null && st.restUntil > now;
  // The rest is counted from the clock on the wall, so it is right after a phone call too.
  useEffect(() => { setNow(Date.now()); if (st.restUntil === null) return undefined; const id = setInterval(() => { setNow(Date.now()); if (Date.now() >= (st.restUntil ?? 0)) clearInterval(id); }, 250); return () => clearInterval(id); }, [st.restUntil]);
  const name = screenName(st, counting);
  useEffect(() => { if (Platform.OS === 'web') window.parent.postMessage({ type: 'form-preview:screen', screen: name }, '*'); }, [name]);
  const room = useMemo(() => ({ width, height, scale, calm }), [width, height, scale, calm]), edge = height >= insets.tallFrom ? insets.tall : insets.short;
  return (
    <RoomContext.Provider value={room}>
      <View style={[s.root, st.screen === 'done' && s.deep]} testID={`wk2-screen-${name}`}>
        <ScrollView key={st.screen} style={s.fill} contentContainerStyle={s.grow} keyboardShouldPersistTaps="handled">
          <View style={[s.column, { paddingTop: edge.top, paddingBottom: edge.bottom }]}>
            {st.screen === 'list' ? <ListScreen st={st} act={act} /> : st.screen === 'done' ? <DoneScreen st={st} act={act} /> : <SetScreen st={st} act={act} now={now} />}
          </View>
        </ScrollView>
      </View>
    </RoomContext.Provider>
  );
}
