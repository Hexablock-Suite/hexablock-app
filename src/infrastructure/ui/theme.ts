// The design tokens of the screens (#169). They copy the tokens of the team prototype,
// https://prototipo-hexablock.vercel.app/: a scene of sky, hills and grass, wood signs
// and sun-yellow buttons with a lip below them.
// Since #679 they also hold the colors of the stars, of the stone path of the map and of the
// locked tiles, and the durations and the curves of the motion.

export const palette = {
  sky: '#9AD0F0',
  cloud: '#F6F2EE',
  hill: '#5C7A93',
  grass: '#7DBA5A',
  grassShade: '#5E9A40',
  ink: '#2B2522',
  inkMuted: '#6A5D57',
  panel: '#F6F2EE',
  trim: '#DCD2E0',
  wood: '#A6786A',
  woodLight: '#C4917F',
  woodDark: '#7E5649',
  sun: '#FDC22E',
  sunDeep: '#DE9512',
  sunInk: '#5A3100',
  ribbon: '#DD5136',
  ribbonDeep: '#B03A24',
  white: '#FFFFFF',
  shade: 'rgba(0, 0, 0, 0.22)',
  // The header pill inside a sign and the stones of the path of the map (#679).
  panelTan: '#DCCBBE',
  // The counter that floats on the scene, as the total of stars of the map (#679).
  glass: 'rgba(46, 68, 88, 0.7)',
  // A won star and a star still to win (#679).
  starOn: '#FFC93C',
  starOff: '#A9A6AD',
  // A level tile that is still locked (#679).
  disabled: '#D8D0CB',
  disabledInk: '#5E534D',
  // The veil behind a prompt over the game screen (#177).
  scrim: 'rgba(43, 37, 34, 0.6)',
  // The second light zone at the top of a piece, and the shine of a button (#678).
  sheen: 'rgba(255, 255, 255, 0.35)',
  // The stone platform under the board (#678): its top face, the light part of a sunken slot,
  // and the thickness of the platform with the sunken rim of each slot.
  stoneTop: '#D8CCBF',
  stoneSlot: '#C7B8A9',
  stoneSide: '#A99888',
} as const;

// The eight piece colors of the prototype (#678). The pieces are flat, so two colors also differ
// in lightness, not only in hue.
export const pieceColors = {
  red: '#EF5B5B',
  orange: '#F7953A',
  yellow: '#FFC93C',
  green: '#5CC86F',
  teal: '#2EC4B6',
  blue: '#4C8DF0',
  purple: '#9B6CF0',
  pink: '#F06FB0',
} as const;

// The two colors of one world on the map: the stone and its light inner face.
export interface WorldTone {
  readonly tone: string;
  readonly wash: string;
}

// The kind of the animated landmark of a world on the map (#679). `landmarks.tsx` draws each one.
export type LandmarkKind = 'train' | 'hive' | 'towers' | 'fountain';

// How one game looks on the map and on its game screen (#298, #679): its world colors, the
// landmark of its world, and the share of free spaces of its board below which Hexi turns
// nervous. A game whose board fills up on the way to a victory, as Fit, has no such share.
// The share only changes the face of the mascot: no rule of the game reads it.
export interface WorldLook extends WorldTone {
  readonly landmark: LandmarkKind;
  readonly nervousBelow?: number;
}

// The world colors of the prototype, in the order of the registry: orange, green, pink, blue.
// A fifth world takes the first color again.
const WORLD_TONES: readonly WorldTone[] = [
  { tone: '#F57A2A', wash: '#FFD9BC' },
  { tone: '#36B587', wash: '#C9EEDD' },
  { tone: '#E8708A', wash: '#F7C3C7' },
  { tone: '#4C9BE0', wash: '#CBE4F8' },
];

// The world colors by their look, for the scenes of the game screen (#678): each registry entry
// pairs its game with a scene, and each scene takes the colors of its own look.
export const tones = {
  orange: WORLD_TONES[0],
  green: WORLD_TONES[1],
  pink: WORLD_TONES[2],
  blue: WORLD_TONES[3],
} as const;

// The world colors at `position`, from 0. The parts that name no game take them by position:
// the stones of the home screen, the Fit pieces and the Merge tiles. Each entry of the game
// registry declares the colors of its game (#298), and the map takes them from there.
export function worldTone(position: number): WorldTone {
  return WORLD_TONES[position % WORLD_TONES.length];
}

// The count of world colors. The home screen shows one stone for each color.
export const WORLD_TONE_COUNT = WORLD_TONES.length;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

// The widest column of the content of a screen, in points (#287). On a phone the column fills
// the screen. On a wide window, as the web build on a desktop, the content stays in a centered
// column, and the scenery still fills the window. The column is a style, not a measure
// of the window, so the server render of the web export and the browser give the same layout.
export const CONTENT_WIDTH = 560;

// The style of the centered content column. A screen gives it to the view that holds its content.
export const column = { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center' } as const;

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;

// The height of the lip below a button, a sign or a stone. A pressed button sinks by its lip.
export const lip = { sm: 3, md: 6, lg: 9 } as const;

// The soft shadow of a sign and of a button.
export const shadow = {
  sign: '0 18px 28px rgba(0, 0, 0, 0.18)',
  soft: '0 8px 14px rgba(0, 0, 0, 0.14)',
} as const;

// The durations of the motion tokens of the prototype, in milliseconds (#679).
export const duration = { tap: 90, fast: 160, base: 280, sign: 560, slow: 900 } as const;

// The cubic curves of the motion tokens (#679): what enters bounces, what leaves speeds up.
// `motion.ts` turns them into the easing functions of the animation library.
export const curve = {
  bounce: [0.34, 1.56, 0.64, 1],
  out: [0.22, 1, 0.36, 1],
  in: [0.55, 0, 1, 0.45],
} as const;

// The one face of the app, as in the team prototype (#678): Young Serif, bundled in
// `assets/fonts/` under the SIL Open Font License (docs/ASSETS.md). `CompositionRootProvider`
// loads it with `expo-font` under this family name before the first screen.
export const FONT_FAMILY = 'YoungSerif';

// The style of every text: Young Serif in its one weight, with lining figures. Without them the
// face draws old-style figures that rise and drop from the line, so «8192» looks like another face.
// The face has no bold and no italic, so no style asks for either: the system would fake them.
// A number that changes in place, as a score, also takes `tabular-nums`, so it does not shake.
export const display = {
  fontFamily: FONT_FAMILY,
  fontWeight: '400',
  fontVariant: ['lining-nums'],
} as const;

// The line height of a text of `size` points in Young Serif: the ascent and the descent of the face,
// 1046 and 366 units of its 1000, so 1.412 times the size, rounded up (#679). A shorter line cuts
// the top of the figures on iOS, and on the web inside a text of one line, which hides what
// overflows. A text that changes in place, as the score, takes this height.
export function lineFor(size: number): number {
  return Math.ceil(size * 1.412);
}

// The face of a Merge tile and the color of its number (#177).
export interface TileTone {
  readonly face: string;
  readonly ink: string;
}

// The tones of the Merge tiles, one for each doubling from the tile of 2 up to the tile of 2048:
// the scale of the team prototype, from cream to warm, with the tile of 2048, the target of the
// app, in the gold of a won star (#678). The number is ink up to 32 and on 2048, and white from
// 64 to 1024, as the tokens of the prototype say.
const TILE_TONES: readonly TileTone[] = [
  { face: '#F4EFE9', ink: palette.ink },
  { face: '#EDE1C9', ink: palette.ink },
  { face: '#FFD08A', ink: palette.ink },
  { face: '#FFB061', ink: palette.ink },
  { face: '#F7854A', ink: palette.ink },
  { face: '#E2504F', ink: palette.white },
  { face: '#D94F8F', ink: palette.white },
  { face: '#A65FE0', ink: palette.white },
  { face: '#6F62E0', ink: palette.white },
  { face: '#3F7FE0', ink: palette.white },
  { face: '#FFC93C', ink: palette.ink },
];

// The tone of the Merge tile `step` doublings above the tile of 2. A larger tile keeps
// the tone of 2048, and a step below 0 takes the tone of 2.
export function tileTone(step: number): TileTone {
  return TILE_TONES[Math.max(0, Math.min(step, TILE_TONES.length - 1))];
}
