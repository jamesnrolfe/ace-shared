/**
 * @jest-environment node
 */
// node, for its global TextEncoder - the reference the hash is checked against
import {
  AVATAR_TEXT_COLOUR,
  oklchToHex,
  stringToAvatarColour,
  stringToHue,
} from "../stringColour";

/** WCAG relative luminance of "#RRGGBB". */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("stringToHue", () => {
  // the hash as FireVerify Admin's flow diagram had it (TextEncoder), so
  // moving it here changes no value's colour
  const previousHue = (s: string): number => {
    let h = 0x811c9dc5;
    for (const byte of new TextEncoder().encode(s)) {
      h ^= byte;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h % 360;
  };

  it.each([
    "",
    "jsmith",
    "1 Ebury Square",
    "Block J - Montagu",
    "Ünïcödé £€",
    "🔥 Fire door",
    "lone \ud800 surrogate",
  ])("matches the previous hash for %j", (s) => {
    expect(stringToHue(s)).toBe(previousHue(s));
  });

  it("is a whole degree, 0-359", () => {
    for (const s of ["a", "b", "jsmith", "x".repeat(500)]) {
      const hue = stringToHue(s);
      expect(Number.isInteger(hue)).toBe(true);
      expect(hue).toBeGreaterThanOrEqual(0);
      expect(hue).toBeLessThan(360);
    }
  });
});

describe("oklchToHex", () => {
  it("gives black and white at the ends", () => {
    expect(oklchToHex(0, 0, 0)).toBe("#000000");
    expect(oklchToHex(1, 0, 0)).toBe("#ffffff");
  });

  it("brings an out-of-gamut colour into range", () => {
    expect(oklchToHex(0.6, 0.4, 140)).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("stringToAvatarColour", () => {
  it("is the same for the same username", () => {
    expect(stringToAvatarColour("jsmith")).toBe(stringToAvatarColour("jsmith"));
  });

  it("keeps its initials readable (WCAG AA) at every hue", () => {
    let worst = Number.POSITIVE_INFINITY;
    for (let hue = 0; hue < 360; hue++) {
      worst = Math.min(worst, contrast(oklchToHex(0.52, 0.13, hue), AVATAR_TEXT_COLOUR));
    }
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });
});
