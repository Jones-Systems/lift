// What every page of the first launch shares.
import { createContext, useContext } from 'react';
import type { Answers, PageId, Update } from './model';

export type Flow = {
  page: PageId; a: Answers; set: Update; go: (to: PageId) => void; next: () => void; back: () => void;
  /** Opens the view for talking or typing. */ talk: () => void;
  /** Puts a sheet over the page. */ open: (sheet: { title: string; body: React.ReactNode }) => void; close: () => void;
  size: number; setSize: (size: number) => void; top: number; bottom: number;
};
export const FlowContext = createContext<Flow | null>(null);
export function useFlow(): Flow { const flow = useContext(FlowContext); if (!flow) throw new Error('This page belongs to the first launch'); return flow; }
