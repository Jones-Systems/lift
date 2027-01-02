// The ways to begin. Each one draws nothing unless the address asked for this version.
import { createContext, useContext } from 'react';
import { View } from 'react-native';
import { Button, IconButton, Row } from '../../kit';
import { makeStyles, space, useLook } from '../../look';

/** `here` holds the screen as it is. `under` closes the sheet or Coach first, for someone who only opened it to get here. `elsewhere` asks where the problem is. */
export type From = 'here' | 'under' | 'elsewhere';
export type Starter = { start: (from?: From) => void };
export const StartContext = createContext<Starter | null>(null);
export const useReport = () => useContext(StartContext);

/** Words that ask for this, said or typed to Coach. */
export const asksToReport = (said: string) => /\breport\b[^.?!]*\b(problem|bug|issue|mistake|something)\b|\b(bug|glitch)\b|\b(app|screen|button|page|form)\b[^.?!]*\b(broken|stuck|frozen|not working|isn.t working|doesn.t work|won.t work)\b/i.test(said);

/** In Coach, under its answers. */
export function ReportLine({ from }: { from: From }) {
  const report = useReport(), styles = useStyles(), { roomy, short } = useLook(); if (!report || roomy || short) return null;
  return <Button small kind="plain" icon="bug" testID="report-from-coach" label="Report a problem here" onPress={() => report.start(from)} style={styles.line} />;
}
/** Where there is only room for the picture of it: the top of a sheet, and Coach on a small phone or with large text. */
export function ReportIcon({ from = 'here', tight }: { from?: From; /** Only where the line above has no room. */ tight?: boolean }) {
  const report = useReport(), { roomy, short } = useLook(); if (!report || (tight && !roomy && !short)) return null;
  return <IconButton bare icon="bug" testID="report-here" label="Report a problem here" onPress={() => report.start(from)} />;
}
export function ReportRow({ from, sub }: { from: From; sub: string }) {
  const report = useReport(); return report ? <View><Row icon="bug" testID="report-row" title="Report a problem" sub={sub} onPress={() => report.start(from)} /></View> : null;
}
const useStyles = makeStyles(() => ({ line: { alignSelf: 'flex-start', marginLeft: -space.s8 } }));
