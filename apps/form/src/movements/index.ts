// The movement library: what it knows about each movement, and the person who shows it. See README.md.
export type { Family, Gear, Level, LibraryHost, LibraryKeep, MovementItem, Muscle, Step } from './contract';
export { extremeCare, levelMeans, levelName, levels } from './data/levels';
export { movementById, movements, searchMovements } from './data/movements';
export { difference, muscles, partName, parts, works } from './data/muscles';
export { alone, pathOf } from './data/paths';
export { bodyCredit, figureCredit } from './figure/body/credits';
export { stills } from './figure/body/stills';
export { makeTurn, type Turn } from './figure/figure';
export { Mover } from './figure/Mover';
export { Moving } from './figure/Moving';
