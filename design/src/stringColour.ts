/**
 * A colour of its own for any text - worked out from the text itself, so the
 * same text is always the same colour, everywhere and every session, with no
 * palette to keep in step. Used for the flow diagram's values (FireVerify
 * Admin) and for users' initials avatars (Admin and ReInspector), keyed by
 * username.
 *
 * The hash picks only the hue. Lightness and chroma (how vivid) are fixed,
 * in OKLCH - where equal lightness looks equally light whatever the hue - so
 * every colour is as bright and as readable as the next: none muddy, washed
 * out or near-black, as the hash's raw bytes as RGB would give.
 *
 * Plain TS, no DOM or CSS: React Native has neither CSS variables nor
 * `oklch()`, so colours for it come out as hex (see {@link oklchToHex}).
 */

/**
 * The string as UTF-8 bytes - by hand, as `TextEncoder` isn't in every
 * React Native runtime. Lone surrogates encode as U+FFFD, as TextEncoder's do.
 */
function utf8Bytes(s: string): number[] {
  const bytes: number[] = [];
  for (const char of s) {
    // for..of walks code points, so a surrogate pair arrives whole
    let cp = char.codePointAt(0) ?? 0xfffd;
    if (cp >= 0xd800 && cp <= 0xdfff) cp = 0xfffd;
    if (cp < 0x80) {
      bytes.push(cp);
    } else if (cp < 0x800) {
      bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f),
      );
    }
  }
  return bytes;
}

/** 32-bit FNV-1a over the string's UTF-8 bytes. */
function fnv1a32(s: string): number {
  let h = 0x811c9dc5;
  for (const byte of utf8Bytes(s)) {
    h ^= byte;
    // * 0x01000193, kept to 32 bits (Math.imul wraps as C would)
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** The string's hue, 0-359 degrees - spread evenly round the wheel. */
export function stringToHue(s: string): number {
  return fnv1a32(s) % 360;
}

/** OKLCH to linear sRGB, each channel nominally 0-1 (outside: out of gamut). */
function oklchToLinearRgb(l: number, c: number, hueDeg: number): readonly [number, number, number] {
  const h = (hueDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
}

const inGamut = (rgb: readonly number[]): boolean =>
  rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4);

/** Linear channel to an sRGB byte. */
function toByte(linear: number): number {
  const v = Math.min(1, Math.max(0, linear));
  const srgb = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.round(srgb * 255);
}

/**
 * An OKLCH colour as hex ("#RRGGBB"), for anywhere `oklch()` can't go (e.g.
 * React Native). Where the colour is beyond what a screen shows, its chroma
 * comes down until it fits - keeping its lightness and hue, as a browser
 * mapping `oklch()` would.
 */
export function oklchToHex(l: number, c: number, hueDeg: number): string {
  let chroma = c;
  let rgb = oklchToLinearRgb(l, chroma, hueDeg);
  while (!inGamut(rgb) && chroma > 0) {
    chroma = Math.max(0, chroma - 0.005);
    rgb = oklchToLinearRgb(l, chroma, hueDeg);
  }
  return `#${rgb.map((v) => toByte(v).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * An initials avatar's background: dark enough under {@link AVATAR_TEXT_COLOUR}
 * to read at any hue (WCAG AA, 4.5:1), vivid enough to tell users apart.
 */
const AVATAR_LIGHTNESS = 0.52;
const AVATAR_CHROMA = 0.13;

/** The initials on an avatar coloured by {@link stringToAvatarColour}. */
export const AVATAR_TEXT_COLOUR = "#FFFFFF";

/**
 * A user's avatar colour, from their username - the same in every app, for
 * as long as the username stays the same. Hex, so it works on web and native.
 */
export function stringToAvatarColour(key: string): string {
  return oklchToHex(AVATAR_LIGHTNESS, AVATAR_CHROMA, stringToHue(key));
}
