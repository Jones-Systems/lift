// The Workout tab: what is in it before you start, the workout itself, and the celebration.
import { useEffect, useRef } from 'react';
import type { FormApp } from '../core/useFormApp';
import { WorkoutFinish } from './WorkoutFinish';
import { WorkoutLive } from './WorkoutLive';
import { WorkoutReady } from './WorkoutReady';

export function Workout({ app }: { app: FormApp }) {
  const { session } = app.state;
  /** Where the white of the page before begins, so starting pours it away from there. Null until this tab has been seen. */
  const edge = useRef<number | null>(null);
  useEffect(() => { edge.current ??= 0; }, []);
  if (!session) return <WorkoutReady app={app} onEdge={(y) => { edge.current = y; }} />;
  if (session.phase === 'finished') return <WorkoutFinish app={app} session={session} />;
  return <WorkoutLive app={app} session={session} white={edge.current} />;
}
