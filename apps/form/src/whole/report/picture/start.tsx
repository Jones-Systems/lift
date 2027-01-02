// How a report begins. Coach, Help and the pause sheet place these; without `&report=1` they draw nothing.
import { createContext, useContext } from 'react';
import { Button, Row } from '../../kit';
import { space } from '../../look';

/** Where someone was when they asked. Coach and the pause sheet are only the way in; Help is almost never the page with the problem. */
export type From = 'here' | 'coach' | 'pause' | 'help';
export type Reporting = { start: (from: From) => void; /** Someone told Coach the app is wrong. True when that began a report. */ heard: (said: string) => boolean };
export const ReportContext = createContext<Reporting | null>(null);
export const useReporting = () => useContext(ReportContext);

/** One quiet line at the end of Coach. */
export function ReportWay({ from }: { from: From }) {
  const report = useReporting(); if (!report) return null;
  return <Button small kind="plain" icon="bug" testID="report-start" label="Report a problem" onPress={() => report.start(from)} style={way} />;
}
const way = { alignSelf: 'flex-start', paddingHorizontal: space.s4 } as const;
/** A row among others. */
export function ReportRow({ from, sub = 'Point at it in a picture of the page' }: { from: From; sub?: string }) {
  const report = useReporting(); if (!report) return null;
  return <Row icon="bug" testID="report-start" title="Show us a problem" sub={sub} onPress={() => report.start(from)} />;
}
