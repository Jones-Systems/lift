// The chat onboarding in the design gallery: `?gallery=1&page=onboarding-chat`, with `&state=` for a screen, `&person=` for
// who answers, `&text=ax2` for the largest text and `&motion=reduced`. It ends in the app itself.
import { useCallback, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { PREVIEW_TEXT_SCALE } from '../../gallery/GalleryPreview';
import { TextScaleOverride, L } from '../../variants/a/theme';
import OpenMat3D from '../../variants/d';
import { ChatOnboarding, played, type Begin } from './ChatOnboarding';
import { begin, type Session } from './coach';
import { PEOPLE, personOf } from './people';
import type { Plan } from './plan';

function query(): URLSearchParams { try { return new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''); } catch { return new URLSearchParams(); } }
function announce(screen: string): void { if (Platform.OS === 'web' && window.parent && window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); }

/** A screen by name. `ask-<question>` opens the conversation at that question. */
function beginAt(state: string, person: string | null): Begin {
  const who = person === 'nobody' ? 'nobody' as const : personOf(person) ?? PEOPLE[0], own = who === 'nobody' ? PEOPLE[0] : who;
  if (state.startsWith('ask-')) return { page: 'talk', session: played(own, state.slice(4)), person: who };
  switch (state) {
    case 'hello': return { page: 'talk', person: who };
    case 'talking': return { page: 'talk', talking: true, person: who };
    case 'permission': return { page: 'talk', sheet: 'allow', person: who };
    case 'first': { let x: Session | null = played(own); while (x && x.turns.length > 1) x = x.past; return { page: 'talk', session: x ?? begin(own.name, 'Apple'), person: who }; }
    case 'end': return { page: 'talk', session: played(own), person: who };
    case 'about': return { page: 'about', session: played(own), person: who };
    case 'about-early': { let x: Session | null = played(own); while (x && x.turns.length > 1) x = x.past; return { page: 'about', session: x ?? undefined, person: who }; }
    case 'about-open': return { page: 'about', session: played(own), focus: query().get('row') ?? 'move:floor', person: who };
    case 'review': return { page: 'review', session: played(own), person: who };
    case 'plan': return { page: 'plan', session: played(own), person: who };
    case 'urgent': return { page: 'talk', session: played(own), safety: 'urgent', person: who };
    case 'checked': return { page: 'talk', session: played(own), safety: 'checked', person: who };
    case 'health': return { page: 'talk', session: played(own, 'numbers'), sheet: 'health', person: who };
    case 'pass': return { page: 'talk', session: played(own, 'health'), sheet: 'pass', person: who };
    default: return { person: who };
  }
}

export function ChatOnboardingGallery() {
  const [opts] = useState(() => { const q = query(), text = q.get('text'); return { start: beginAt(q.get('state') ?? '', q.get('person')), app: q.get('state') === 'today', scale: text === 'ax2' || text === 'large' ? PREVIEW_TEXT_SCALE[text] : null, calm: q.get('motion') === 'reduced', bare: q.get('chrome') === '0' }; });
  const first = useMemo(() => { if (!opts.app) return null; const q = personOf(query().get('person')) ?? PEOPLE[0]; return played(q); }, [opts.app]);
  const [done, setDone] = useState<{ session: Session; plan: Plan } | null>(null), finish = useCallback((session: Session, plan: Plan) => setDone({ session, plan }), []);
  void first;
  return (
    <View style={[s.page, !opts.bare && s.framed]}><TextScaleOverride fontScale={opts.scale}>{done ? <OpenMat3D onScreenChange={announce} /> : <ChatOnboarding start={opts.start} calm={opts.calm} onScreen={announce} onDone={finish} />}</TextScaleOverride></View>
  );
}
const s = StyleSheet.create({ page: { flex: 1, width: '100%', alignSelf: 'center' }, framed: { maxWidth: L.viewport.largeWidth } });
