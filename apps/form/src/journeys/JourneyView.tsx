import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { HomeSlotContext } from '../features/contract';
import { MotionProvider } from '../features/shared/motionProvider';
import { Reflection, type ReflectionControls } from './account/reflection';
import { Coach } from './coach';
import { Harbor } from './harbor';
import { Field } from './harbor/Field';
import { toneOf } from './harbor/tone';
import { announceScreen, nameOf, pageOf, type ScreenName } from './preview';
import { Tempo } from './tempo';
import { useJourney } from './navigation';
import type { Journey, Tab } from './model';
import type { JourneyPort } from './port';
import { Progress, SessionDetail } from './progress';
import { Evidence } from './shared/Evidence';
import { Library, MovementPage, type Search } from './shared/Library';
import { EditPlan, Plan } from './shared/Plan';
import { Settings } from './shared/Settings';
import { Reschedule, WeekPage } from './shared/Week';
import { Finish, Sets } from './shared/Workout';
import { d, moods, palettes, s } from './shared/tokens';
import { Appearance, Copy, Notice } from './shared/ui';

type Props = { data: JourneyPort; compare?: () => void; temporary?: boolean; ctx?: HomeSlotContext; feedback?: ReflectionControls; screen?: ScreenName };
function Panel({ j, ctx, feedback, temporary, search, set }: {
  j: Journey; ctx?: HomeSlotContext; feedback?: ReflectionControls; temporary: boolean; search: Search; set(next: Search): void;
}) {
  switch (j.route.page) {
    case 'preview': case 'plan': return <Plan j={j} />;
    case 'progress': return <Progress j={j} />;
    case 'reflection': return feedback ? <Reflection j={j} controls={feedback} /> : <SessionDetail j={j} />;
    case 'detail': return <SessionDetail j={j} />;
    case 'coach': return <Coach j={j} ctx={ctx} />;
    case 'settings': return <Settings j={j} temporary={temporary} />;
    case 'week': return <WeekPage key={j.route.date} j={j} />;
    case 'reschedule': return <Reschedule j={j} />;
    case 'evidence': return <Evidence j={j} />;
    case 'guide': case 'cues': return <MovementPage j={j} />;
    case 'library': return <Library j={j} search={search} set={set} />;
    case 'sets': return <Sets j={j} />;
    case 'finish': return <Finish j={j} />;
    default: return null;
  }
}

export function JourneyView({ data, compare, ctx, feedback, temporary = false, screen }: Props) {
  const { j, message, transition, nested, editor } = useJourney(data, compare);
  const [search, setSearch] = useState<Search>({ query: '', filter: 'All' });
  const t = useRef(new Animated.Value(1)).current;
  const inset = useSafeAreaInsets();
  const harbor = j.variant === 'harbor';
  const mood = harbor ? toneOf(j) : undefined;
  const p = mood ? moods[mood] : palettes[j.variant];
  const { page } = j.route;
  const Presentation = harbor ? Harbor : Tempo;
  const canSwipe = nested || page === 'workout' || page === 'receipt';
  const opened = useRef(false);
  useEffect(() => {
    if (!screen || opened.current) return;
    opened.current = true;
    if (screen === 'rest') j.run?.save();
    const next = pageOf[screen];
    if (next && ['plan', 'library', 'progress', 'coach'].includes(next)) j.select(next as Tab);
    else if (next) j.go(next, next === 'guide' ? { guide: j.run?.move } : {});
  }, []);
  const showing = harbor ? nameOf(j.route, j.run) : undefined;
  useEffect(() => { if (showing) announceScreen(showing); }, [showing]);
  const back = useRef(j.back);
  back.current = j.back;
  const swipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, drag) => drag.x0 < 28 && drag.dx > 18 && Math.abs(drag.dy) < 12,
    onPanResponderRelease: (_, drag) => {
      if (drag.dx > 58 && drag.dx > Math.abs(drag.dy) * 1.6) back.current();
    },
  })).current;
  useLayoutEffect(() => {
    if (j.quiet) { t.setValue(1); return; }
    t.setValue(0);
    const animation = Animated.timing(t, {
      toValue: 1, duration: shade.current.crossing ? 420 : transition === 'tab' ? 178 : 255, easing: Easing.bezier(0.2, 0.76, 0.23, 1),
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [page, j.route.date, j.quiet, transition, t]);
  // Between a light and a dark page the color leads, and words arrive once they can be read on it.
  const dark = mood === 'work' || mood === 'rest';
  const shade = useRef({ page: '', dark, crossing: false });
  if (shade.current.page !== page) shade.current = { page, dark, crossing: !!shade.current.page && shade.current.dark !== dark };
  const progress = t.interpolate({ inputRange: [0, 1], outputRange: [transition === 'back' ? -16 : 22, 0] });
  const opacity = shade.current.crossing ? t.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0, 0, 1] })
    : t.interpolate({ inputRange: [0, 1], outputRange: [harbor ? 0 : 0.72, 1] });
  const style = { opacity, transform: transition === 'tab' || page === 'workout' ? [{ translateY: progress }] : [{ translateX: progress }] };
  return <MotionProvider reduceMotion={j.quiet}>
    <Appearance value={{ variant: j.variant, large: data.prefs.largeText, mood }}>
      <View style={[s.fill, s.clip, { backgroundColor: p.paper }]} testID={'journey-' + page}
        {...(canSwipe && Platform.OS === 'ios' ? swipe.panHandlers : {})}>
        {harbor && <Field j={j} />}
        <Animated.View style={[s.fill, !j.quiet && style]}>
          <Presentation j={j}>
            {/* Opening a movement or cue from the review must preserve unsaved swaps and locks. */}
            {editor && <View style={page === editor.page ? s.fill : s.hidden}
              accessibilityElementsHidden={page !== editor.page} importantForAccessibility={page !== editor.page ? 'no-hide-descendants' : 'auto'}>
              <EditPlan j={{ ...j, route: editor }} />
            </View>}
            <Panel j={j} ctx={ctx} feedback={feedback} temporary={temporary} search={search} set={setSearch} />
          </Presentation>
        </Animated.View>
        {data.problem ? <ScrollView style={s.alertDock} keyboardShouldPersistTaps="handled"
          contentContainerStyle={[s.alertInset, { paddingBottom: inset.bottom + d.gap }]}>
          <Notice issue={data.problem} />
        </ScrollView>
          : !!message && <View pointerEvents="none" style={[s.toast, { top: inset.top + d.compact }]}>
            <View style={[s.notice, { backgroundColor: p.ink, shadowColor: p.shadow }]}>
              <Copy variant="label" color={p.white} center live>{message}</Copy>
            </View>
          </View>}
      </View>
    </Appearance>
  </MotionProvider>;
}
