// How much room the page can give the stage. The question scroller and the anchored footer come first: on a short
// window the stage draws at its compact sizes, and while the keyboard is up it tucks away entirely. `stageRoom` is
// the pure rule; `useStageRoom` reads the window and the keyboard.
import { useEffect, useState } from 'react';
import { Keyboard, Platform, useWindowDimensions } from 'react-native';

export type StageRoom = 'full' | 'short' | 'tucked';

/**
 * Below this window height, in points, the stage uses its compact sizes: a 4.7-inch iPhone (667), a zoomed
 * display, or a window shortened by an in-call or split-view bar. Every current 6.1-inch and larger iPhone is
 * above it.
 */
export const SHORT_WINDOW = 700;

export function stageRoom({ keyboard, windowHeight }: { keyboard: boolean; windowHeight: number }): StageRoom {
  if (keyboard) return 'tucked';
  if (Number.isFinite(windowHeight) && windowHeight > 0 && windowHeight < SHORT_WINDOW) return 'short';
  return 'full';
}

/**
 * iOS's first accessibility text size (AX1) scales body text about 1.65 times. From there, on a short window, the
 * hero figure and a display title cannot both clear the footer, so the figure steps down to its compact size.
 */
export const ACCESSIBILITY_TEXT_SCALE = 1.6;

/** True when the stage should give up its hero size for the question: accessibility text on a short window. */
export function stageCrowded({ room, fontScale }: { room: StageRoom; fontScale: number }): boolean {
  return room === 'short' && Number.isFinite(fontScale) && fontScale >= ACCESSIBILITY_TEXT_SCALE;
}

/**
 * The live room. iOS reports the keyboard as it starts to move (`keyboardWill…`), so the stage tucks in step with
 * it; Android only reports once it has moved. Web never reports a keyboard.
 */
export function useStageRoom(): StageRoom {
  const { height } = useWindowDimensions();
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboard(true));
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboard(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);
  return stageRoom({ keyboard, windowHeight: height });
}
