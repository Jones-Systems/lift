// The gallery page for "Build your own workout or program": ten takes on one feature.
//   ?gallery=1&page=set-tbw&chrome=0&v=1 … v=10, with &state=<name> for the main moments of each (see NOTES.md).
// Everything is invented and kept in memory. Nothing is saved, sent or started.
import { useFonts } from 'expo-font';
import { useMemo, type ComponentType } from 'react';
import { Platform } from 'react-native';
import { framedGalleryPage } from '../../../gallery/FramedGalleryPage';
import { Box, Frame } from './kit';
import { looks, type Look } from './tokens';
import { Take1 } from './v1';
import { Take2 } from './v2';
import { Take3 } from './v3';
import { Take4 } from './v4';
import { Take5 } from './v5';
import { Take6 } from './v6';
import { Take7 } from './v7';
import { Take8 } from './v8';
import { Take9 } from './v9';
import { Take10 } from './v10';

export type Take = { title: string; look: Look; Screen: ComponentType<{ state: string }> };
export const TAKES: readonly Take[] = [
  { title: '1. Standard: write it like a note', look: looks.standard, Screen: Take1 }, { title: '2. Standard: from your trainer’s sheet', look: looks.standard, Screen: Take2 },
  { title: '3. Standard: starts from a sentence', look: looks.standard, Screen: Take3 }, { title: '4. Standard: collect it from what you have done', look: looks.standard, Screen: Take4 },
  { title: '5. Refined: point at the body', look: looks.refined, Screen: Take5 }, { title: '6. Refined: four places to fill', look: looks.refined, Screen: Take6 }, { title: '7. Refined: the week comes first', look: looks.refined, Screen: Take7 },
  { title: '8. Clinical: fill the minutes', look: looks.clinical, Screen: Take8 }, { title: '9. Clinical: set the first and last week', look: looks.clinical, Screen: Take9 }, { title: '10. Clinical: build from your own pieces', look: looks.clinical, Screen: Take10 },
];
const asked = (name: string): string => { try { return Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get(name)?.trim().toLowerCase() ?? '' : ''; } catch { return ''; } };

function TenTakes() {
  const [ready] = useFonts({ TbwNewsreader400: require('./assets/Newsreader400.ttf'), TbwNewsreader500: require('./assets/Newsreader500.ttf'), TbwNewsreaderItalic400: require('./assets/NewsreaderItalic400.ttf') });
  const { take, state } = useMemo(() => ({ take: TAKES[Math.min(TAKES.length, Math.max(1, Number(asked('v')) || 1)) - 1], state: asked('state') }), []);
  if (!ready) return <Box f bg={take.look.paper} />;
  return <Frame look={take.look} title={take.title}><take.Screen state={state} /></Frame>;
}
export const SetTbwGallery = framedGalleryPage({
  id: 'set-tbw', title: 'Build your own workout', subtitle: 'Ten takes on one feature · invented data', captionLead: 'Build your own workout', Page: TenTakes,
  limits: 'Invented data, kept in memory. The photo is a drawn stand-in and Coach answers from a short list of rules. This page does not prove photo reading, language understanding, saving or VoiceOver.',
});
