// Short phrases the history repeats.
import { entryVolume, type HistoryEntry } from '../core/history';
import { numberText } from '../core/library';

export const minutesText = (minutes: number) => `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
export const weightText = (entry: HistoryEntry) => { const kg = entryVolume(entry); return kg ? `${numberText(kg)} kg` : 'bodyweight'; };
