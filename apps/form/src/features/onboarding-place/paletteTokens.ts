// The day's colours, in Form's warm paper, deep green, mist and sun-gold family. Every colour in the scene comes from one palette, and the palette comes from the hour, so
// the sky, the hills, the walls, the floor and the words all move from first light to evening together.
export type Look = 'soft' | 'clear';

const FIELDS = [
  'skyTop', 'skyMid', 'skyLow', 'haze', 'sun', 'glow', 'cloud', 'cloudShade',
  'hillFar', 'hillMid', 'hillNear', 'tree', 'treeLight', 'lake', 'lakeShine', 'meadow', 'meadowDeep', 'path', 'stone', 'stoneShade', 'flower',
  'wall', 'wallShade', 'wallLight', 'trim', 'floor', 'floorLine', 'rug', 'rugLine', 'gymWall', 'gymFloor', 'gymLine',
  'wood', 'woodShade', 'metal', 'metalShade', 'coral', 'teal', 'marigold', 'leaf', 'leafDeep', 'clay', 'shadow',
  'ink', 'inkSoft', 'onGround', 'onGroundSoft', 'pebble', 'pebbleEdge', 'lit', 'onLit', 'action', 'onAction',
] as const;
type Field = (typeof FIELDS)[number];
export type Palette = Readonly<Record<Field, string> & {
  /** 0 by day, 1 when the stars are out. */
  stars: number;
  /** 0 by day, 1 when lamps are on. */
  lamp: number;
  look: Look;
}>;
type Key = { hour: number; stars: number; lamp: number; c: Record<Field, string> };

const K = (hour: number, stars: number, lamp: number, list: string): Key => {
  const parts = list.trim().split(/\s+/);
  if (parts.length !== FIELDS.length) throw new Error(`palette ${hour}: ${parts.length} of ${FIELDS.length}`);
  return { hour, stars, lamp, c: Object.fromEntries(FIELDS.map((f, i) => [f, parts[i]])) as Record<Field, string> };
};

const KEYS: readonly Key[] = [
  K(5.8, 0.2, 0, `
    #C6D6D5 #E8E0D4 #F3DFBF #F8EDD0 #FBF5E5 #ECC78D #FBF4E8 #D3DBD7
    #B1C1BC #93AAA0 #779382 #516B60 #8DA58E #E7DDCC #F7F1E1 #D8DDC9 #AEBBA7 #EBE3D3 #BBB9AE #918F86 #C18F79
    #F0EADE #D5CCBC #F8F4EC #8C7661 #D3C6B3 #B6A793 #AD8371 #E3D0BC #DFE7E4 #CAD3D0 #A4B2AD
    #97795D #705842 #C0CAC8 #889592 #B57B65 #467074 #CDAB72 #7D9685 #526D62 #A67760 #274C46
    #123D35 #2C4F49 #123D35 #2C4F49 #DEE3D9 #78867F #FFFEFA #123D35 #17584B #FFFFFF`),
  K(7.8, 0, 0, `
    #C3D8DA #E2EAE5 #F8EDD3 #FBF5E5 #FCF8EB #EFD294 #FFFFFF #E2E7E3
    #ACC0C1 #91ADA7 #789886 #4A715F #759A7E #B8D2D5 #F9F8EE #D3DCC5 #AFBEA3 #EEE5CE #C5C1B6 #98958B #C4927C
    #F6F0E4 #DED3C0 #FCF9F1 #997D64 #E0D2BB #C1AF94 #B38572 #E9D6C3 #E6EEEA #CED8D5 #A7B6B1
    #A48361 #7D5F45 #C9D2D1 #8D9A99 #BA7A61 #3E7473 #CFAB6E #759875 #496B5A #B07D62 #24483F
    #123D35 #2C4F49 #123D35 #2F5149 #E5EBDB #77877A #FFFEFA #123D35 #17584B #FFFFFF`),
  K(10.6, 0, 0, `
    #B1CFD6 #D4E4E4 #EFF5ED #F7F9F2 #FDFBEF #F3DFAD #FFFFFF #DFE9E7
    #A2BCBF #85A7A3 #6B937F #426653 #6C9375 #9FC4CB #F3F8F7 #CCD9BD #A7BC9D #EEE6D0 #CAC7BD #9B9990 #C5927D
    #F7F2E7 #DFD6C4 #FDFAF4 #9C8166 #E2D5BF #C4B399 #B48370 #EDDAC8 #E9F1EF #D3DCDA #A9B9B6
    #A78664 #806246 #CCD5D5 #8F9D9C #BB7A60 #397372 #D0AD6F #719870 #466A58 #B48165 #22463D
    #123D35 #2C4F49 #123D35 #2C4C43 #E1E8D5 #738574 #FFFEFA #123D35 #17584B #FFFFFF`),
  K(13.4, 0, 0, `
    #A9CAD2 #CCDFE1 #E9F2ED #F4F8F2 #FEFDF4 #F7EAC3 #FFFFFF #DBE5E5
    #9DB9BD #82A5A1 #66907B #3F6351 #699172 #96BFC7 #F4F9F8 #C8D6B8 #A1B897 #EFE7D2 #CDCAC1 #9D9B93 #C6947E
    #F9F3E9 #E2D9C7 #FDFBF6 #9F8369 #E6DAC4 #C8B89D #B58571 #EEDDCB #ECF3F1 #D6E0DE #ADBDBA
    #AB8966 #836548 #CFD7D7 #92A09F #BD7C62 #387271 #D1AF70 #6F976D #446956 #B78467 #21453C
    #123D35 #2C4F49 #123D35 #35503F #F2E9DA #8D8372 #FFFEFA #123D35 #17584B #FFFFFF`),
  K(16, 0, 0, `
    #B7D0D2 #DDE5DD #F5EBD3 #FBF4E4 #FCF7E4 #F0D69E #FFFFFF #E6E6DD
    #A8BAB9 #92AA9D #7D9A7E #4B6C55 #7D9B73 #A8C4C5 #F8F6EA #D4D9B8 #B3C49C #F0E5C9 #CCC6B9 #9C9688 #C48F7A
    #F6EEDF #DFD1BB #FBF7EC #9D7F63 #E2D2B7 #C2AD8F #B17D69 #EBD6C0 #EDEEE6 #D6D8CF #B0B8B1
    #AA845F #806040 #D0D4CE #939A96 #BA755C #3E7471 #CFA969 #79996C #4A6A54 #B17E61 #2A443A
    #123D35 #2C4F49 #1B3A30 #3C4E3B #EFE4CF #8D826F #FFFEF6 #123D35 #17584B #FFFFFF`),
  K(17.8, 0, 0.25, `
    #DEBB9A #E7CCA7 #F4E2B9 #F8EDD0 #FBF5E5 #E9BD80 #FAF0DD #DEB696
    #BBA18B #A09578 #828B65 #566644 #909769 #E4CBAA #F7F2DE #D2C7A0 #B0A781 #F0E0BB #C4B49A #958770 #BE866F
    #ECD9BD #D3BA9B #F5E9D3 #85654A #D3BB9A #B39676 #A6725D #E6CAAF #E8D9BF #D3C1A4 #AC9D80
    #A0754D #765132 #D7C7A5 #9C8B6D #B66E54 #457068 #CA9D5F #849262 #546947 #A66F51 #4A3A1E
    #15332B #2F4636 #15332B #35472F #EAD9BD #8A775C #FFF9E6 #15332B #144C40 #FFFFFF`),
  K(19.2, 0.55, 0.8, `
    #2B4144 #405858 #D3A486 #EECBA9 #F3DFBC #DAA17A #838F89 #4C5F5D
    #586F6D #445A58 #354A48 #263937 #435A56 #8E9688 #EDD4B7 #41524F #344340 #8F8776 #6A726C #4D5651 #C6947D
    #485751 #374440 #80796A #25312D #494F46 #383E37 #855F52 #C4A28C #455856 #374845 #70837F
    #7E654D #594737 #8E9F9A #60726E #BD7F66 #588680 #E1BF85 #69826D #4B6356 #9C6E58 #0B2523
    #FFF9E9 #DDE8DC #FFF9E9 #DCE6DA #55635D #97A59F #FAEDCA #14332C #F3CC86 #123D35`),
  K(20.4, 1, 1, `
    #1A282E #2E4348 #4F6B69 #798C82 #FCF7E9 #C9DDD9 #4A5E5D #334848
    #394F51 #2D4142 #233535 #192728 #334A47 #40575A #E6EFE8 #2E3F3D #233131 #616A60 #556260 #3D4846 #AC8371
    #3B4946 #2C3836 #7B7261 #1B2623 #3A423D #2C322E #77564A #B4927E #334746 #283837 #5E7270
    #725C47 #4F3F31 #7E908D #516562 #B47862 #507D77 #E1C084 #5B7463 #42584E #8E6450 #071B1C
    #FFFAEC #D7E5DC #FFFAEC #D7E3D9 #485854 #8E9E99 #FBEFD1 #123029 #F3CE88 #123D35`),
];

export const FIRST_HOUR = KEYS[0].hour;
export const LAST_HOUR = KEYS[KEYS.length - 1].hour;

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
/** Mixes two #RRGGBB colours; `amount` 0 is `a`, 1 is `b`. */
export function mix(a: string, b: string, amount: number): string {
  return `#${[0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * amount).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

const cache = new Map<string, Palette>();

/** Colours at an hour of the day. `clear` keeps the same place but calms it and widens every contrast. */
export function paletteAt(hour: number, look: Look = 'soft'): Palette {
  const id = `${hour.toFixed(2)}:${look}`;
  const known = cache.get(id);
  if (known) return known;
  const h = Math.min(LAST_HOUR, Math.max(FIRST_HOUR, hour));
  const next = Math.max(1, KEYS.findIndex((k) => k.hour >= h));
  const a = KEYS[next - 1];
  const b = KEYS[next];
  const u = (h - a.hour) / (b.hour - a.hour);
  const out = { look, stars: a.stars + (b.stars - a.stars) * u, lamp: a.lamp + (b.lamp - a.lamp) * u } as Record<string, unknown>;
  for (const f of FIELDS) out[f] = mix(a.c[f], b.c[f], u);
  let p = out as Palette;
  if (look === 'clear') p = clear(p);
  cache.set(id, p);
  return p;
}

const WHITE = '#FFFFFF';
const NIGHT = '#04181A';
function clear(p: Palette): Palette {
  const dark = p.lamp > 0.5;
  const far = dark ? NIGHT : WHITE;
  const ink = dark ? WHITE : '#08221D';
  const calm = (value: string, amount: number) => mix(value, far, amount);
  return {
    ...p,
    skyTop: calm(p.skyTop, 0.5), skyMid: calm(p.skyMid, 0.55), skyLow: calm(p.skyLow, 0.5), haze: calm(p.haze, 0.4),
    wall: calm(p.wall, 0.55), wallShade: calm(p.wallShade, 0.4), wallLight: calm(p.wallLight, 0.5),
    floor: calm(p.floor, 0.55), floorLine: calm(p.floorLine, 0.5), meadow: calm(p.meadow, 0.55), meadowDeep: calm(p.meadowDeep, 0.3),
    gymWall: calm(p.gymWall, 0.5), gymFloor: calm(p.gymFloor, 0.55), gymLine: calm(p.gymLine, 0.3),
    ink, inkSoft: ink, onGround: ink, onGroundSoft: ink,
    pebble: dark ? '#0C2E30' : WHITE, pebbleEdge: ink, lit: dark ? '#FFE9B0' : '#0A3B30', onLit: dark ? '#08221D' : WHITE,
    action: dark ? '#FFD36B' : '#0A3B30', onAction: dark ? '#08221D' : WHITE,
  };
}

/** The colour of the calm foreground that the questions sit on, by kind of place. */
export function groundOf(p: Palette, place: 'home' | 'outside' | 'gym' | null): string {
  return place === 'home' ? p.floor : place === 'gym' ? p.gymFloor : p.meadow;
}
export function wallOf(p: Palette, place: 'home' | 'outside' | 'gym' | null): string {
  return place === 'home' ? p.wall : place === 'gym' ? p.gymWall : p.skyMid;
}
