import React, { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { HomeSlotContext } from '../features/contract';
import { MotionProvider } from '../features/shared/motionProvider';
import { Reflection, type ReflectionControls } from './account/reflection';
import { Coach } from './coach';
import { Harbor } from './harbor';
import { Tempo } from './tempo';
import type { PreviewScreen } from './tempo/preview';
import { useJourney } from './navigation';
import type { Journey } from './model';
import type { JourneyPort } from './port';
import { Progress, SessionDetail } from './progress';
import { Evidence } from './shared/Evidence';
import { Library, MovementPage, type Search } from './shared/Library';
import { EditPlan, Plan } from './shared/Plan';
import { Settings } from './shared/Settings';
import { Reschedule, WeekPage } from './shared/Week';
import { Finish, Sets } from './shared/Workout';
import { d, palettes, s } from './shared/tokens';
import { Appearance, Copy, Notice } from './shared/ui';

// Tempo's sample says its news where the change happened, so these pages need no second message over them.
const inline: ReadonlySet<string> = new Set(['today', 'plan', 'progress', 'week', 'reschedule']);

type Props = { data: JourneyPort; compare?: () => void; temporary?: boolean; opening?: PreviewScreen; ctx?: HomeSlotContext; feedback?: ReflectionControls };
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

export function JourneyView({ data, compare, ctx, feedback, temporary = false, opening }: Props) {
  const { j, message, transition, nested, editor } = useJourney(data, compare);
  const [search, setSearch] = useState<Search>({ query: '', filter: 'All' });
  const t = useRef(new Animated.Value(1)).current;
  const inset = useSafeAreaInsets();
  const p = palettes[j.variant];
  const { page } = j.route;
  const Presentation = j.variant === 'harbor' ? Harbor : Tempo;
  const canSwipe = nested || page === 'workout' || page === 'receipt';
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
      toValue: 1, duration: transition === 'tab' ? 178 : 255, easing: Easing.bezier(0.2, 0.76, 0.23, 1),
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [page, j.route.date, j.quiet, transition, t]);
  const progress = t.interpolate({ inputRange: [0, 1], outputRange: [transition === 'back' ? -16 : 22, 0] });
  const opacity = t.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] });
  const style = { opacity, transform: transition === 'tab' || page === 'workout' ? [{ translateY: progress }] : [{ translateX: progress }] };
  return <MotionProvider reduceMotion={j.quiet}>
    <Appearance value={{ variant: j.variant, large: data.prefs.largeText }}>
      <View style={[s.fill, s.clip, { backgroundColor: p.paper }]} testID={'journey-' + page}
        {...(canSwipe && Platform.OS === 'ios' ? swipe.panHandlers : {})}>
        <Animated.View style={[s.fill, // Tempo moves its own pages.
          !j.quiet && j.variant !== 'tempo' && style]}>
          <Presentation j={j} opening={opening} temporary={temporary}>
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
          : !!message && !(j.variant === 'tempo' && data.sample && inline.has(page)) && <View pointerEvents="none" style={[s.toast, j.variant === 'tempo'
            ? { top: 'auto', bottom: inset.bottom + d.short + d.gap } : { top: inset.top + d.compact }]}>
            <View style={[s.notice, { backgroundColor: p.ink, shadowColor: p.shadow }]}>
              <Copy variant="label" color={p.white} center live>{message}</Copy>
            </View>
          </View>}
      </View>
    </Appearance>
  </MotionProvider>;
}
