// The paint of the muscle figure: body, working and helping muscles from quiet to hardest, their light, floor shadow and steel.
import type { Look } from './looks';

export const LOOKS: Look[] = [
  { id: 'chart', name: 'Muscle chart', line: 'The gym-poster figure, in soft light', bg: ['#eef6fb', '#d3e5f0'], ink: '#1d2a33', dim: '#566874', primary: '#f0622d', secondary: '#4a97dc', effort: { main: ['#f98075', '#d41920', '#7b0007'], help: ['#7db1fb', '#2976dc', '#0a4185'] },
    veil: '#d6dbdf', clear: { main: ['#ff6a5f', '#e02a26', '#8a0009'], help: ['#5e9ef8', '#2f7be0', '#0a4590'] }, lit: { main: ['#ff6a5f', '#e02a26', '#98000b'], help: ['#5e9ef8', '#2f7be0', '#09489c'], halo: ['#ff3b30', '#2f86ff'] },
    shadow: '#2b4252', shade: 0.34, pool: '#000000', body: '#ccd1d5', shorts: '#4a5159', seam: 0.1, contrast: 0.6, shine: 0.12, prop: { steel: '#6b7780', flat: 0.1 } },
  { id: 'evening', name: 'Evening', line: 'The muscle chart for dark mode', bg: ['#1a212a', '#1d252f'], ink: '#eef3f7', dim: '#93a1ae', primary: '#ff7a45', secondary: '#5cb3ff', dark: true, effort: { main: ['#f47f73', '#d02526', '#7d0008'], help: ['#7caef5', '#2f77d7', '#0b4288'] },
    veil: '#c6ced6', clear: { main: ['#ff6a5f', '#dc2b28', '#8a0009'], help: ['#5e9ef8', '#2f7be0', '#0b4590'] }, lit: { main: ['#ff6a5f', '#dc2b28', '#9c000c'], help: ['#5e9ef8', '#2f7be0', '#0a49a0'], halo: ['#ff3026', '#2a80ff'] },
    shadow: '#05080b', shade: 0.72, pool: '#27323d', body: '#8f9ba7', shorts: '#38424d', seam: 0.12, contrast: 0.55, shine: 0.14, prop: { steel: '#5d6a77', flat: 0.1 } },
];
