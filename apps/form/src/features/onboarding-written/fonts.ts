// Newsreader (SIL Open Font License 1.1, see fonts/newsreader-OFL.txt), cut to the sizes this design uses. Loaded only here,
// so the rest of the app does not carry it.
import { useFonts } from 'expo-font';

const written = {
  WrittenDisplay: require('./fonts/WrittenDisplay.ttf'),
  WrittenText: require('./fonts/WrittenText.ttf'),
  WrittenTextMedium: require('./fonts/WrittenTextMedium.ttf'),
  WrittenItalic: require('./fonts/WrittenItalic.ttf'),
};

/** True once the lettering is ready, or could not load: the words always show. */
export function useWrittenFonts(): boolean {
  const [loaded, error] = useFonts(written);
  return loaded || error !== null;
}
