// src/lib/og.ts — the picture a link shows when it is shared (1200 × 630, build time only). A card is one picture of the
// version it leads to and one title: the opening shows its two roads, a page of the game version what hangs on the neon
// street (a work on the big screen, the owner's photo on a lit sign), a page of the general version what hangs on the
// museum's wall. sharp composes the picture, satori sets the words, both are written as one JPEG.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import sharp, { type OverlayOptions } from 'sharp';
import { subsetSerifKo } from '../../scripts/fonts/build.mjs';

/** What stands beside the title. Paths are absolute file paths. */
export type OgPicture =
  | { kind: 'street'; at: 'fork' | 'door' } // the neon street: from the fork, or at the arcade's door
  | { kind: 'screen'; path: string } // a work on the big screen across the street
  | { kind: 'sign'; path: string } // a photo on a lit sign
  | { kind: 'room' } // the museum's first room
  | { kind: 'frame'; path: string }; // a picture in a frame on the wall

/** A title in two halves that break only between them ('게이머' / '& 게임 데이터 분석가'). */
export type OgRole = readonly [string, string];

/** One card. Titles never name a game trademark (buildOgMap enforces it). */
export type OgInput =
  | { look: 'game' | 'museum'; title: string | OgRole; name: string; role?: string; picture: OgPicture }
  | { look: 'opening'; name: string; game: OgRole; data: OgRole };

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const require = createRequire(import.meta.url);
/** From the project's root: the built endpoint is not where this file is. */
const scene = (name: string): string => join(process.cwd(), 'src/assets/scene', `${name}.webp`);

// satori and sharp cannot read CSS variables, so the colours are literals here: the one accepted exception to "no colour
// literals outside tokens.css". Each equals the token named in tests/unit/og.test.ts, which fails when either side drifts.
export const OG_COLORS = {
  night: '#07080F', // --gp-k0
  strong: '#FFFFFF', // --gp-t0
  soft: '#C3C8DD', // --gp-t2
  cyan: '#00E5FF', // --gp-cy
  pink: '#FF2E93', // --gp-mg
  screen: '#F6F8FC', // --gp-w-panel
  wall: '#F4F3F0', // --ed-bg
  lit: '#FBFAF8', // --ed-lit
  ink: '#1A1F3C', // --ed-ink
  ink2: '#50556F', // --ed-ink-2
  mat: '#FFFFFF', // --ed-mat
  oakTop: '#D9B98D', // --ed-oak-1
  oakRight: '#C6A172', // --ed-oak-2
  oakBottom: '#B48D5F', // --ed-oak-3
  oakLeft: '#CFAB7C', // --ed-oak-4
} as const;
const C = OG_COLORS;

// ── the picture ────────────────────────────────────────────────────────────────────────────────────────────────────

const svg = (width: number, height: number, body: string): Buffer =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`);

/** An image whose left part fades out: nothing at `from`, all of it from `to` on (px of the image). */
async function fadeLeft(image: Buffer, width: number, height: number, from: number, to: number): Promise<Buffer> {
  const mask = svg(width, height, `<defs><linearGradient id="m" gradientUnits="userSpaceOnUse" x1="${from}" x2="${to}"><stop offset="0" stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="white"/></linearGradient></defs><rect width="${width}" height="${height}" fill="url(#m)"/>`);
  return sharp(image).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
}

/** A picture whole inside a box, on `ground` where the box is wider or higher. */
const fitted = (path: string, width: number, height: number, ground: string): Promise<Buffer> =>
  sharp(path).resize({ width, height, fit: 'contain', background: ground }).flatten({ background: ground }).png().toBuffer();

/** The street's end of the opening's road by night, in the right part of the card. */
async function street(at: 'fork' | 'door'): Promise<OverlayOptions[]> {
  const width = 720;
  const cut = at === 'fork' ? { left: 0, top: 130, width: 1200, height: 1050 } : { left: 90, top: 722, width: 720, height: 630 };
  const image = await sharp(scene('road-night')).extract(cut).resize(width, OG_HEIGHT).png().toBuffer();
  return [{ input: await fadeLeft(image, width, OG_HEIGHT, 0, 300), left: OG_WIDTH - width, top: 0 }];
}

/** The big screen across the street. stage.webp is 2300 × 1000; its screen lies at the same percentages as in Screen.astro. */
async function screen(path: string): Promise<OverlayOptions[]> {
  const face = { width: 584, height: 329, right: 52, top: 92 };
  const stage = { width: Math.round(face.width / 0.47059), height: Math.round(face.height / 0.60882) };
  const left = OG_WIDTH - face.right - face.width;
  const at = { left: left - Math.round(stage.width * 0.26471), top: face.top - Math.round(stage.height * 0.02976) };
  const picture = await fitted(path, face.width, face.height, C.screen);
  // the wet road mirrors the screen: upside down, out of focus, multiplied so the asphalt stays dark
  const wetTop = Math.round(stage.height * 0.8064);
  const wetHeight = stage.height - wetTop;
  const wet = await sharp(await sharp(picture).flip().blur(5).png().toBuffer()).extract({ left: 0, top: 0, width: face.width, height: wetHeight }).png().toBuffer();
  const drawn = await sharp(scene('stage'))
    .resize(stage.width, stage.height)
    .composite([
      { input: picture, left: left - at.left, top: face.top - at.top },
      { input: wet, left: left - at.left, top: wetTop, blend: 'multiply' },
    ])
    .png()
    .toBuffer();
  const width = Math.min(stage.width, OG_WIDTH - at.left);
  const cut = await sharp(drawn).extract({ left: 0, top: 0, width, height: Math.min(stage.height, OG_HEIGHT - at.top) }).png().toBuffer();
  const height = Math.min(stage.height, OG_HEIGHT - at.top);
  // the words end on the night, not on the machine, the lamp and the passer-by at the stage's left
  const image = await fadeLeft(cut, width, height, 250, left - at.left - 20);
  // the stage ends in the night above and below
  const edges = svg(OG_WIDTH, OG_HEIGHT, `<defs><linearGradient id="b" x2="0" y2="1"><stop offset=".8" stop-color="${C.night}" stop-opacity="0"/><stop offset=".97" stop-color="${C.night}"/></linearGradient><linearGradient id="t" x2="0" y2="1"><stop offset="0" stop-color="${C.night}"/><stop offset="1" stop-color="${C.night}" stop-opacity="0"/></linearGradient></defs><rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#b)"/><rect y="${at.top}" width="${left - 34}" height="60" fill="url(#t)"/>`);
  return [{ input: image, left: at.left, top: at.top }, { input: edges, left: 0, top: 0 }];
}

/** The owner's photo on an upright sign between a pink and a cyan tube, their light on the wall around it. */
async function sign(path: string): Promise<OverlayOptions[]> {
  const w = 330;
  const h = 440;
  const x = OG_WIDTH - 120 - w;
  const y = 82;
  const photo = await sharp(path).resize({ width: w, height: h, fit: 'cover', position: 'top' }).png().toBuffer();
  const tube = (left: number, colour: string): string => `<rect x="${left}" y="${y - 12}" width="6" height="${h + 24}" rx="3" fill="${colour}"/>`;
  const both = tube(x - 28, C.pink) + tube(x + w + 22, C.cyan);
  const light = svg(OG_WIDTH, OG_HEIGHT, `<defs><filter id="g" x="-300%" width="700%" y="-20%" height="140%"><feGaussianBlur stdDeviation="26"/></filter><filter id="n" x="-300%" width="700%" y="-10%" height="120%"><feGaussianBlur stdDeviation="7"/></filter></defs><g filter="url(#g)" opacity=".9">${both}</g><g filter="url(#n)">${both}</g>${tube(x - 28, C.pink)}${tube(x + w + 22, C.cyan)}<g fill="${C.strong}" opacity=".85"><rect x="${x - 26}" y="${y - 8}" width="2" height="${h + 16}"/><rect x="${x + w + 24}" y="${y - 8}" width="2" height="${h + 16}"/></g>`);
  return [{ input: light, left: 0, top: 0 }, { input: photo, left: x, top: y }];
}

/** The museum's first room: its wall, the painted map in its frame, the floor. */
async function room(): Promise<OverlayOptions[]> {
  const image = await sharp(scene('room')).resize({ width: OG_WIDTH }).extract({ left: 0, top: 84, width: OG_WIDTH, height: OG_HEIGHT }).png().toBuffer();
  return [{ input: image, left: 0, top: 0 }];
}

/** A picture in the museum's oak frame, on its white mount, with the lamp's light and the frame's shadow on the wall. */
async function frame(path: string): Promise<OverlayOptions[]> {
  const oak = 13;
  const mount = 26;
  const { width: iw = 4, height: ih = 3 } = await sharp(path).metadata();
  const scale = Math.min(478 / iw, 396 / ih);
  const w = Math.round(iw * scale);
  const h = Math.round(ih * scale);
  const W = w + 2 * (oak + mount);
  const H = h + 2 * (oak + mount);
  const x = OG_WIDTH - 72 - W;
  const y = Math.round((OG_HEIGHT - H) / 2) - 14;
  const picture = await sharp(path).resize(w, h).flatten({ background: C.mat }).png().toBuffer();
  const side = (points: string, colour: string): string => `<polygon points="${points}" fill="${colour}"/>`;
  const wall = svg(OG_WIDTH, OG_HEIGHT, `<defs><radialGradient id="l" gradientUnits="userSpaceOnUse" cx="${x + W / 2}" cy="${y + H / 2}" r="620"><stop offset="0" stop-color="${C.mat}"/><stop offset="1" stop-color="${C.lit}" stop-opacity="0"/></radialGradient><filter id="s" x="-20%" width="140%" y="-20%" height="150%"><feGaussianBlur stdDeviation="15"/></filter><filter id="n" x="-10%" width="120%" y="-10%" height="120%"><feGaussianBlur stdDeviation="3"/></filter></defs>`
    + `<rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#l)"/>`
    + `<rect x="${x + 10}" y="${y + 26}" width="${W - 20}" height="${H - 4}" fill="black" opacity=".26" filter="url(#s)"/><rect x="${x}" y="${y + 4}" width="${W}" height="${H}" fill="black" opacity=".2" filter="url(#n)"/>`
    + side(`${x},${y} ${x + W},${y} ${x + W - oak},${y + oak} ${x + oak},${y + oak}`, C.oakTop)
    + side(`${x + W},${y} ${x + W},${y + H} ${x + W - oak},${y + H - oak} ${x + W - oak},${y + oak}`, C.oakRight)
    + side(`${x + W},${y + H} ${x},${y + H} ${x + oak},${y + H - oak} ${x + W - oak},${y + H - oak}`, C.oakBottom)
    + side(`${x},${y + H} ${x},${y} ${x + oak},${y + oak} ${x + oak},${y + H - oak}`, C.oakLeft)
    + `<rect x="${x + oak}" y="${y + oak}" width="${W - 2 * oak}" height="${H - 2 * oak}" fill="${C.mat}"/>`);
  return [{ input: wall, left: 0, top: 0 }, { input: picture, left: x + oak + mount, top: y + oak + mount }];
}

/** The opening: the neon street on the left, the painted walk on the right, the signpost on the seam between them. */
async function fork(): Promise<OverlayOptions[]> {
  const half = OG_WIDTH / 2;
  const road = (name: string, top: number): Promise<Buffer> => sharp(scene(name)).resize({ width: half }).extract({ left: 0, top, width: half, height: OG_HEIGHT }).png().toBuffer();
  const [night, day, post] = await Promise.all([road('road-night', 0), road('road-day', 50), sharp(scene('signpost')).resize({ height: 400 }).png().toBuffer({ resolveWithObject: true })]);
  const top = 268;
  const shade = (id: string, colour: string): string => `<linearGradient id="${id}" x2="0" y2="1"><stop offset="0" stop-color="${colour}" stop-opacity="0"/><stop offset=".5" stop-color="${colour}" stop-opacity=".8"/><stop offset="1" stop-color="${colour}"/></linearGradient>`;
  return [
    { input: night, left: 0, top: 0 },
    { input: day, left: half, top: 0 },
    { input: svg(OG_WIDTH, OG_HEIGHT, `<defs>${shade('n', C.night)}${shade('d', C.wall)}<linearGradient id="s" x2="0" y2="1"><stop offset=".3" stop-color="${C.night}" stop-opacity=".92"/><stop offset="1" stop-color="${C.night}" stop-opacity="0"/></linearGradient></defs><rect width="${half}" height="170" fill="url(#s)"/><rect y="370" width="${half}" height="260" fill="url(#n)"/><rect x="${half}" y="370" width="${half}" height="260" fill="url(#d)"/>`), left: 0, top: 0 },
    { input: await sharp(post.data).extract({ left: 0, top: 0, width: post.info.width, height: Math.min(post.info.height, OG_HEIGHT - top) }).png().toBuffer(), left: Math.round(half - post.info.width / 2), top },
  ];
}

const DRAW = {
  street: (p: Extract<OgPicture, { kind: 'street' }>) => street(p.at),
  screen: (p: Extract<OgPicture, { kind: 'screen' }>) => screen(p.path),
  sign: (p: Extract<OgPicture, { kind: 'sign' }>) => sign(p.path),
  room: () => room(),
  frame: (p: Extract<OgPicture, { kind: 'frame' }>) => frame(p.path),
} as const;

// ── the words ──────────────────────────────────────────────────────────────────────────────────────────────────────

type OgFont = { name: string; data: Buffer; weight: 400 | 700 | 800; style: 'normal' };
type El = { type: string; props: Record<string, unknown> };

const SANS = 'Pretendard';
/** The museum's typeface as satori knows it. */
const SERIF = 'SB Museum OG';
// Static OTFs (satori needs TTF/OTF/WOFF, not woff2). Read at build time only; never shipped to dist.
const pretendard = async (file: 'Regular' | 'Bold' | 'ExtraBold', weight: OgFont['weight']): Promise<OgFont> =>
  ({ name: SANS, data: await readFile(require.resolve(`pretendard/dist/public/static/Pretendard-${file}.otf`)), weight, style: 'normal' });

let sansFonts: Promise<OgFont[]> | null = null;
const serifFonts = new Map<string, Promise<Buffer | null>>();
/**
 * Gowun Batang Bold with exactly the characters of `text` (satori reads neither WOFF2 nor unicode-range slices, so the
 * build cuts a TrueType file per title with scripts/fonts/build.mjs). null when the face has none of them.
 */
export function ogSerifFont(text: string): Promise<Buffer | null> {
  let font = serifFonts.get(text);
  if (!font) {
    font = subsetSerifKo(text, { format: 'sfnt', family: 'museum', latin: true }).then((result) => result.data);
    serifFonts.set(text, font);
  }
  return font;
}

const h = (type: string, style: Record<string, unknown>, children?: unknown): El => ({ type, props: { style, children } });

/** A title's size and widest line by its length: short names large, a long title in four lines beside its picture. */
export function ogTitleSize(title: string): number {
  // Hangul is about twice as wide as Latin
  const width = [...title].reduce((sum, ch) => sum + (/[\u1100-\uFFDC]/.test(ch) ? 1 : /[A-Z&]/.test(ch) ? 0.72 : 0.54), 0);
  return width <= 8 ? 76 : width <= 14 ? 64 : width <= 24 ? 54 : 46;
}

const halves = (parts: OgRole, style: Record<string, unknown>): El =>
  h('div', { display: 'flex', flexWrap: 'wrap', ...style }, parts.map((part, i) => h('span', { marginRight: i === 0 ? '.24em' : 0 }, part.replaceAll(' ', '\u00a0'))));

function words(input: OgInput): El {
  const full = { width: '100%', height: '100%', display: 'flex', fontFamily: SANS } as const;
  if (input.look === 'opening') {
    const half = (style: Record<string, unknown>, children: unknown[]): El => h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '50%', height: '100%', padding: '44px 52px 48px', ...style }, children);
    return h('div', full, [
      half({ color: C.strong }, [
        h('div', { display: 'flex', fontSize: 34, fontWeight: 800 }, input.name),
        halves(input.game, { width: 470, fontSize: 50, fontWeight: 800, lineHeight: 1.2, letterSpacing: '-0.02em' }),
      ]),
      half({ color: C.ink }, [
        h('div', { display: 'flex', fontSize: 34 }, ''),
        halves(input.data, { width: 496, fontFamily: SERIF, fontSize: 50, fontWeight: 700, lineHeight: 1.24, letterSpacing: '-0.02em' }),
      ]),
    ]);
  }
  const museum = input.look === 'museum';
  const face = { width: museum ? 470 : 456, fontFamily: museum ? SERIF : SANS, fontWeight: museum ? 700 : 800, lineHeight: 1.22, letterSpacing: '-0.02em' };
  return h('div', { ...full, flexDirection: 'column', justifyContent: 'center', padding: museum ? '0 0 34px 72px' : '0 0 24px 64px', color: museum ? C.ink : C.strong }, [
    typeof input.title === 'string'
      ? h('div', { display: 'flex', ...face, fontSize: ogTitleSize(input.title), wordBreak: 'keep-all' }, input.title)
      : halves(input.title, { ...face, fontSize: 52 }),
    h('div', { display: 'flex', flexDirection: 'column', marginTop: 22, fontSize: 26, lineHeight: 1.42, color: museum ? C.ink2 : C.soft }, [
      h('span', { fontWeight: 700, color: museum ? C.ink : C.strong }, input.name),
      h('span', {}, input.role ?? ''),
    ]),
  ]);
}

/** 1200 × 630 JPEG, every card under 300 KB. */
export async function renderOg(input: OgInput): Promise<Buffer> {
  const serifWords = input.look === 'opening' ? input.data : input.look === 'museum' ? input.title : null;
  const serifText = serifWords === null ? '' : [serifWords, '\u00a0'].flat().join('');
  const [sans, serif, layers] = await Promise.all([
    (sansFonts ??= Promise.all([pretendard('Regular', 400), pretendard('Bold', 700), pretendard('ExtraBold', 800)])),
    serifText === '' ? null : ogSerifFont(serifText),
    input.look === 'opening' ? fork() : (DRAW[input.picture.kind] as (p: OgPicture) => Promise<OverlayOptions[]>)(input.picture),
  ]);
  const fonts: OgFont[] = serif ? [...sans, { name: SERIF, data: serif, weight: 700, style: 'normal' }] : sans;
  const text = new Resvg(await satori(words(input) as unknown as Parameters<typeof satori>[0], { width: OG_WIDTH, height: OG_HEIGHT, fonts })).render().asPng();
  return sharp({ create: { width: OG_WIDTH, height: OG_HEIGHT, channels: 3, background: input.look === 'museum' ? C.wall : C.night } })
    .composite([...layers, { input: Buffer.from(text), left: 0, top: 0 }])
    .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toBuffer();
}
