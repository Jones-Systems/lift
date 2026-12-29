// Talk about training: a group chat where a workout, an exercise or a question sits in a message and is used from there.
// Everything is invented and kept in memory. Nothing is sent or saved.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { framedGalleryPage } from '../../../gallery/FramedGalleryPage';
import { Chat } from './Chat';
import { GROUPS } from './data';
import { reduce, type Action, type Flow } from './model';
import { MoveScreen } from './MoveScreen';
import type { Route, Sheet } from './nav';
import { DayPage, GroupPage, GroupsPage, WorkoutPage } from './Pages';
import { Sheets } from './Sheets';
import { opening } from './states';
import { color } from './tokens';

const WEB = Platform.OS === 'web' && typeof window !== 'undefined';
const asked = (): string => { try { return WEB ? new URLSearchParams(window.location.search).get('state') ?? '' : ''; } catch { return ''; } };
/** Tells a page that frames the preview which screen shows: a name and nothing else. */
function announce(screen: string) { if (WEB && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); }

const SHEET_NAME = { exercise: 'Share an exercise', workout: 'Share a workout', question: 'Ask a question', report: 'Report a message' } as const;
const ROUTE_NAME = { groups: 'Your groups', exercise: 'Shared exercise', train: 'Trying it', workout: 'Shared workout', day: 'A day in your plan', group: 'Group settings' } as const;
function nameOf(route: Route, sheet: Sheet, s: Flow): string {
  if (sheet) return SHEET_NAME[sheet.at];
  if (route.at !== 'chat') return ROUTE_NAME[route.at];
  const group = GROUPS.find((g) => g.id === s.group)!, count = s.messages[s.group].length;
  return !count ? 'New group' : group.quiet && count === group.messages.length ? 'Quiet group' : 'Group chat';
}
/** How long after you ask the first invented answer comes in, and the gap to the next. */
const ANSWER_MS = 2500;

function TalkAboutTraining() {
  const [start] = useState(() => opening(asked())), [s, dispatch] = useReducer(reduce, start.flow), [route, go] = useState<Route>(start.route), [sheet, setSheet] = useState<Sheet>(start.sheet ?? null);
  const { top, bottom } = useSafeAreaInsets(), screen = nameOf(route, sheet, s), close = useCallback(() => setSheet(null), []), chat = route.at === 'chat';
  // The gallery announces the page's title when it mounts; this comes just after, so the flow's own screen name stands.
  useEffect(() => { const later = setTimeout(() => announce(screen), 0); return () => clearTimeout(later); }, [screen]);
  const waiting = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => waiting.current.forEach(clearTimeout), []);
  const send = useCallback((a: Action) => {
    dispatch(a);
    // Invented people answer a question you ask, so you can see what an answer looks like when it comes in.
    if (a.do === 'ask' && s.group === 'morning' && a.options.length > 1) {
      const id = `me${s.count + 1}`;
      ['Joan', 'Walt', 'Lin'].forEach((who, i) => waiting.current.push(setTimeout(() => dispatch({ do: 'answer', id, who, option: i % 2 }), ANSWER_MS * (i + 1))));
    }
  }, [s.count, s.group]);
  const base = { s, send, go, top, bottom };
  return (
    <View testID="flow-cm2" style={f.fill}>
      <View style={[f.fill, !chat && f.behind]} accessibilityElementsHidden={!chat} importantForAccessibility={chat ? 'auto' : 'no-hide-descendants'}>
        <Chat key={s.group} {...base} sheet={setSheet} openMute={start.bell} openAt={s.group === start.flow.group ? start.openAt : undefined} />
      </View>
      {chat ? null : (
        <View style={f.over}>
          {route.at === 'groups' ? <GroupsPage {...base} /> : route.at === 'group' ? <GroupPage {...base} /> : route.at === 'workout' ? <WorkoutPage {...base} id={route.id} />
            : route.at === 'day' ? <DayPage {...base} day={route.day} from={route.from} /> : <MoveScreen {...base} id={route.id} training={route.at === 'train'} />}
        </View>
      )}
      <Sheets sheet={sheet} s={s} send={send} close={close} bottom={bottom} />
    </View>
  );
}
const f = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.paper }, over: { ...StyleSheet.absoluteFill, backgroundColor: color.paper },
  // Kept in place under other screens, so the conversation is where you left it, and out of reach of keyboard and screen reader.
  behind: (WEB ? { visibility: 'hidden' } : {}) as ViewStyle,
});

export const FlowCm2Gallery = framedGalleryPage({
  id: 'flow-cm2', title: 'Talk about training', subtitle: 'A group chat you can train from · invented people',
  captionLead: 'Talk about training', Page: TalkAboutTraining, limits: 'Invented people and messages, kept in memory. This page does not prove notifications, moderation or real delivery.',
});
