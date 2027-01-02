// The phone's clock turns white while the page behind it is full green.
import { useEffect, useSyncExternalStore } from 'react';

const asks = new Set<object>(), heard = new Set<() => void>(), tell = () => heard.forEach((x) => x());
export const useClockLight = () => useSyncExternalStore((x) => { heard.add(x); return () => { heard.delete(x); }; }, () => asks.size > 0, () => false);
/** Asks for a white clock for as long as `on` holds and the page is showing. */
export function useLightClock(on: boolean) { useEffect(() => { if (!on) return undefined; const me = {}; asks.add(me); tell(); return () => { asks.delete(me); tell(); }; }, [on]); }
