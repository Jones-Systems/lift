// Away from the web there is no live figure yet, so the screen shows words only.
import { Box, W } from './ui';
import type { FigureProps } from './figureProps';
export function Figure({ label }: FigureProps) { return <Box f={1} center middle p={24}><W soft mid>{label}</W></Box>; }
