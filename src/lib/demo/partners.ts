// Demonstration data for the map's partner layer.
//
// BoldUP has no partner programme connected yet: no redemption system and no real
// discount. The partner places on the map are rows of `venues` flagged `partner` AND
// `is_demo` (fictional businesses, seeded by `scripts/lib/demo-places.ts`). This file
// stands in for what a real programme would provide on top: the code a member shows at
// the till, and partner shops that only sell online. Every screen that shows any of it
// carries the « Démo » marker.

/** Small deterministic hash (FNV-1a), so the same partner always gets the same demo code. */
function hash(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** The code shown when an offer is "activated": `BU-XXXX-NN`. It opens nothing: there is nothing to redeem. */
export function demoOfferCode(seed: string): string {
  let value = hash(seed);
  let letters = "";
  for (let i = 0; i < 4; i++) {
    letters += CODE_ALPHABET[value % CODE_ALPHABET.length];
    value = Math.floor(value / CODE_ALPHABET.length);
  }
  return `BU-${letters}-${String(hash(`${seed}#`) % 100).padStart(2, "0")}`;
}

/**
 * A square pattern that looks like a scannable code, drawn next to the demo code.
 * It is decoration: the cells come from a hash, not from any encoding, so no reader
 * can make anything of it. `true` cells are filled.
 */
export function demoCodeMatrix(seed: string, size = 21): boolean[][] {
  const corner = (row: number, col: number): boolean | null => {
    for (const [top, left] of [
      [0, 0],
      [0, size - 7],
      [size - 7, 0],
    ] as const) {
      const r = row - top;
      const c = col - left;
      if (r < -1 || r > 7 || c < -1 || c > 7) continue;
      if (r === -1 || r === 7 || c === -1 || c === 7) return false; // quiet edge around a finder
      const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      return ring !== 2;
    }
    return null;
  };
  let state = hash(seed) || 1;
  const next = () => {
    // xorshift32
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state;
  };
  return Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) => corner(row, col) ?? next() % 100 < 46));
}

/** A partner that only sells online: it has no pin, it is listed with the shops. */
export type OnlineShop = {
  id: string;
  name: string;
  initials: string;
  /** What it sells, in French and English. */
  tagline: { fr: string; en: string };
  offer: { fr: string; en: string };
};

/** Fictional online shops (the prototype's "Shops en ligne"). None of them exists. */
export const ONLINE_SHOPS: readonly OnlineShop[] = [
  {
    id: "online-atelier-proteine",
    name: "L'Atelier Protéine",
    initials: "AP",
    tagline: { fr: "Nutrition sportive, fabriquée en France", en: "Sports nutrition, made in France" },
    offer: { fr: "−25 % sur la première commande", en: "25% off your first order" },
  },
  {
    id: "online-maison-tapis",
    name: "Maison Tapis",
    initials: "MT",
    tagline: { fr: "Tapis et accessoires de yoga et de Pilates", en: "Yoga and Pilates mats and accessories" },
    offer: { fr: "−15 % sur les tapis", en: "15% off mats" },
  },
  {
    id: "online-barre-libre",
    name: "Barre Libre",
    initials: "BL",
    tagline: { fr: "Matériel de street workout et de musculation à domicile", en: "Street workout and home strength equipment" },
    offer: { fr: "Livraison offerte", en: "Free delivery" },
  },
];
