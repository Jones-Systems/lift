// What these screens share: a page that can be heard, and one clear thing to do.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Page, Button } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { canSpeak, readAloud } from '../workout/voice';
import { listening } from './tokens';

/** Reads a screen out loud once someone asks, and stops when the words change or the screen is left. */
export function Listen({ lines, held, onStage }: { lines: readonly string[]; /** Something covers the page. */ held?: boolean; onStage?: boolean }) {
  const { showing } = useSpot(), { narrow } = useLook(), styles = useStyles(), [on, setOn] = useState(false), stop = useRef<(() => void) | null>(null), words = lines.join(' ');
  const halt = useCallback(() => { stop.current?.(); stop.current = null; setOn(false); }, []);
  useEffect(() => halt, [halt, words, showing, held]);
  if (!canSpeak()) return null;
  return <Button small kind="quiet" icon={narrow ? undefined : on ? 'volume-x' : 'volume-2'} testID="listen" label={on ? 'Stop' : 'Listen'} spoken={on ? 'Stop reading' : 'Read this page to me'} style={[styles.listen, onStage && styles.onStage]}
    onPress={() => { if (on) { halt(); return; } halt(); setOn(true); stop.current = readAloud(lines, listening, (i) => setOn(i !== null)); }} />;
}
export function StepPage({ title, testID, lines, children, footer }: { title: string; testID: string; lines?: readonly string[]; children: ReactNode; footer?: ReactNode }) {
  return <Page title={title} testID={testID} trailing={lines ? <Listen lines={lines} /> : undefined} footer={footer}>{children}</Page>;
}
const useStyles = makeStyles(({ c }) => ({ listen: { paddingHorizontal: space.s16 }, onStage: { backgroundColor: c.panel } }));
