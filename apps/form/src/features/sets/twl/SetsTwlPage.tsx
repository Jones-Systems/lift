// The gallery page of these ten takes: `?gallery=1&page=set-twl&chrome=0&v=1` to `v=10`, with `&state=<name>` for each main state
// (logic.ts, STATES). Development surface only; everything is invented and nothing is saved or sent.
import { useFonts } from 'expo-font';
import { useEffect } from 'react';
import { View } from 'react-native';
import { isStateName } from './logic';
import { Stage } from './shells';
import { TwlRoot, useTwl, type Take } from './store';
import { TAKES } from './takes';
import { asked, LookContext, web } from './ui';

const FONTS = { TwlNewsreader400: require('./fonts/Newsreader400.ttf'), TwlNewsreader500: require('./fonts/Newsreader500.ttf') };

/** Tells a page that frames the gallery which version shows. The shell names the page as it mounts, so this comes just after. */
function Announce({ take }: { take: Take }) {
  const { place, of } = useTwl(), phase = of('watch').phase;
  useEffect(() => { if (!web) return undefined; const id = setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: take.title }, '*'), 0); return () => clearTimeout(id); }, [take, place, phase]);
  return null;
}
export function SetsTwlPage() {
  const [ready] = useFonts(FONTS), v = Math.min(TAKES.length, Math.max(1, Number(asked('v')) || 1)), take = TAKES[v - 1], state = asked('state');
  if (!ready) return <View />;
  return <LookContext.Provider value={take.look}><TwlRoot take={take} opening={isStateName(state) ? state : null}><Announce take={take} /><Stage /></TwlRoot></LookContext.Provider>;
}
