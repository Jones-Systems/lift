export type Hex = string;
export const themePresets = {
  open_mat: { label: 'Open Mat',   primary: '#0b6957', accent: '#ffe7b3', paper: '#fcfbf7', surface: '#ffffff', ink: '#193d38', secondary: '#506d65' },
  citrus:   { label: 'Citrus',     primary: '#ffb81f', accent: '#ff8a5c', paper: '#fffaf0', surface: '#ffffff', ink: '#3b2508', secondary: '#6f5530' },
  coral:    { label: 'Coral',      primary: '#c8324b', accent: '#ffc2a8', paper: '#fff7f4', surface: '#ffffff', ink: '#431d27', secondary: '#7a4f59' },
  lagoon:   { label: 'Lagoon',     primary: '#00708a', accent: '#86e3d6', paper: '#f3fcfd', surface: '#ffffff', ink: '#0f3540', secondary: '#476a74' },
  big_sky:  { label: 'Big Sky',    primary: '#1f5fd6', accent: '#ffd75e', paper: '#f5f9ff', surface: '#ffffff', ink: '#16294d', secondary: '#4d6086' },
  grape:    { label: 'Grape Soda', primary: '#6f40d6', accent: '#ffb8df', paper: '#faf7ff', surface: '#ffffff', ink: '#2c1f4f', secondary: '#655885' },
  meadow:   { label: 'Meadow',     primary: '#8fd14f', accent: '#ffe45c', paper: '#f9fdf2', surface: '#ffffff', ink: '#20381a', secondary: '#4f6847' },
  berry:    { label: 'Berry Pop',  primary: '#ba1c7a', accent: '#7fe0ec', paper: '#fff6fb', surface: '#ffffff', ink: '#451639', secondary: '#7a4c6d' },
} as const;
export const semantic = { success: '#2d6147', warning: '#795013', error: '#a52e32' } as const;

export const black = '#000000', white = '#ffffff';
export const cornerRadius = {
  sharp: { button: 4, card: 4, pill: 4 },
  balanced: { button: 14, card: 12, pill: 10 },
  pill: { button: 28, card: 24, pill: 15 },
};
export const densityScale = { compact: 0.75, comfortable: 1, spacious: 1.25 };
export const fontScale = { standard: 1, large: 1.12, larger: 1.25 };

export const formalFonts = { regular: 'SchibstedGrotesk_400Regular', bold: 'SchibstedGrotesk_700Bold' } as const;
