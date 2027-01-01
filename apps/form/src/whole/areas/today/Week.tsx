import { monday, TODAY } from '../../core/dates';
import { Weeks } from './Weeks';

/** This week in one row, to look at: done, still to come, or free. */
export const Week = ({ of = TODAY, onDay }: { of?: string; onDay?: (date: string) => void }) => <Weeks from={monday(of)} onPick={onDay} />;
