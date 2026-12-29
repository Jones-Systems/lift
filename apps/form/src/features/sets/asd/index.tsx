// The gallery page for "Settings, your data, and leaving": `v` picks one of ten takes, `state` opens one moment of it.
// `text` and `motion` follow the gallery. Everything is sample data in memory; nothing is sent, saved or deleted.
import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { useFonts } from 'expo-font';
import { View } from 'react-native';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { kept, reduce, START, type Action, type State } from './data';
import { IDEAS, titleOf } from './ideas';
import { FormProvider, useSystemCalm } from './kit';
import { FONTS, LOOKS } from './looks';
import V1 from './V1';
import V10 from './V10';
import V2 from './V2';
import V3 from './V3';
import V4 from './V4';
import V5 from './V5';
import V6 from './V6';
import V7 from './V7';
import V8 from './V8';
import V9 from './V9';

const TAKES: readonly ComponentType<{ state: string }>[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
const asked = (name: string): string | null => { try { return typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search ?? '').get(name); } catch { return null; } };
const photos = (olderThan: number) => kept(START, 'photos').filter((i) => i.ago > olderThan).map((i) => i.id);
const after = (actions: readonly Action[]): State => actions.reduce(reduce, START);
/** The shared state behind a named moment, reached the way a person would reach it. */
function seed(v: number, state: string): State {
  if (state === 'after') return after([{ do: 'delete' }]);
  if (state === 'waiting') return after([{ do: 'leaveOn', day: 'January 12' }]);
  if (v === 4 && state === 'on') return after([{ do: 'set', key: 'cover', to: true }, { do: 'set', key: 'reminders', to: false }]);
  if (v === 5 && state === 'forgot') return after([{ do: 'remove', ids: photos(100) }]);
  if (v === 7 && state === 'done') return after([{ do: 'set', key: 'text', to: 1 }, { do: 'remove', ids: photos(30) }, { do: 'signOutOthers' }]);
  if (v === 6 && state === 'crossed') return after([{ do: 'remove', ids: ['w7'] }]);
  if (v === 10 && state === 'removed') return after([{ do: 'remove', ids: photos(0) }]);
  if (v === 6 && state === 'problem') return after([{ do: 'copy', to: 'failed' }]);
  if (v === 3 && state === 'problem') return after([{ do: 'copy', to: 'failed' }]);
  if (state === 'changed' || (v === 10 && state === 'setting')) return after([{ do: 'set', key: 'unit', to: 'kg' }]);
  return START;
}
export function SettingsDataGallery() {
  const [ready] = useFonts(FONTS), system = useSystemCalm(), number = Number(asked('v')), v = IDEAS.some((i) => i.v === number) ? number : 1, idea = IDEAS[v - 1], state = asked('state') ?? 'start', known = idea.states.includes(state) ? state : 'start';
  const text = asked('text'), motion = asked('motion'), Take = TAKES[v - 1], from = useMemo(() => seed(v, known), [v, known]), [screen, setScreen] = useState('');
  const onScreen = useCallback((name: string) => setScreen(name), []);
  // The gallery shell names the page when it mounts; this follows it, so the version's own title is the one that stays.
  useEffect(() => { if (typeof window === 'undefined' || !window.parent) return undefined; const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: titleOf(idea) }, '*'), 0); return () => clearTimeout(id); }, [idea, screen]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: LOOKS[idea.look].paper }} />;
  return <FormProvider key={`${v}:${known}`} look={idea.look} from={from} text={text === 'ax2' || text === 'large' ? PREVIEW_TEXT_SCALE[text] : 1} calm={motion === 'reduced' ? true : motion === 'full' ? false : system} onScreen={onScreen}><Take state={known} /></FormProvider>;
}
