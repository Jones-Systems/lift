export type Region = 'head' | 'chest' | 'middle' | 'joints' | 'whole';
export type Spot = 'head' | 'chest' | 'middle' | 'shoulder' | 'back' | 'hip' | 'knee' | 'wrist';
export type PersonProps = { region: Region; /** Places to mark, with a word beside each. */ marks?: readonly { spot: Spot; name: string }[]; calm: boolean; label: string; onReady?: () => void; onFail?: () => void };
