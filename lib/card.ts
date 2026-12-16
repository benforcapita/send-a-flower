import { z } from "zod";
import { validateRecipe, moods, seedSchema, type BouquetRecipe } from "./recipe/schema";
import { mockRecipe } from "./recipe/mock";
import { palettes, preview } from "./recipe/preview";

const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((s) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ""));
export const cardSchema = z.strictObject({
  to: text(60),
  from: text(60),
  message: text(280),
  theme: z.enum(["hand", "serif", "sans"]),
});
export type Card = z.infer<typeof cardSchema>;
export type Gift = { recipe: BouquetRecipe; card: Card };
export function fragment({ recipe, card }: Gift) {
  return "#r=" + encode({ recipe, card });
}
// V3: uint32 seed, mood + font + text flags, palette mask, RGB overrides, UTF-8 text.
// Keep these indexes stable even if the order of the UI options changes.
const linkMoods = ["joyful", "calm", "romantic", "playful", "mysterious", "grateful"] as const;
const linkFonts = ["hand", "serif", "sans"] as const;
const HAS_TO = 32,
  HAS_FROM = 64,
  CUSTOM_MESSAGE = 128;

export function demoFragment({ recipe, card }: Gift) {
  const { to, from, message, theme } = cardSchema.parse(card);
  const header = new Uint8Array(6);
  new DataView(header.buffer).setUint32(0, recipe.seed);
  header[4] = linkMoods.indexOf(recipe.mood) | (linkFonts.indexOf(theme) << 3);
  const rgb: number[] = [];
  recipe.palette.forEach((color, i) => {
    if (color === palettes[recipe.mood][i]) return;
    header[5] |= 1 << i;
    const value = parseInt(color.slice(1), 16);
    rgb.push(value >>> 16, (value >>> 8) & 255, value & 255);
  });
  const fields: string[] = [];
  if (to) {
    header[4] |= HAS_TO;
    fields.push(to);
  }
  if (from) {
    header[4] |= HAS_FROM;
    fields.push(from);
  }
  if (message !== recipe.cardSuggestion) {
    header[4] |= CUSTOM_MESSAGE;
    fields.push(message);
  }
  // cardSchema removes NUL, so it cannot be confused with a typed character.
  const text = new TextEncoder().encode(fields.join("\0"));
  return "#3" + base64url(new Uint8Array([...header, ...rgb, ...text]));
}
function readShortLink(bytes: Uint8Array): Gift {
  const flags = bytes[4],
    mask = bytes[5];
  const mood = linkMoods[flags & 7],
    theme = linkFonts[(flags >> 3) & 3];
  if (bytes.length < 6 || !mood || !theme || mask > 63) throw Error("Invalid link");
  const seed = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
  const palette = palettes[mood].slice();
  let offset = 6;
  for (let i = 0; i < 6; i++) {
    if (!(mask & (1 << i))) continue;
    if (offset + 3 > bytes.length) throw Error("Missing color");
    palette[i] =
      "#" +
      Array.from(bytes.subarray(offset, offset + 3), (n) => n.toString(16).padStart(2, "0")).join("");
    offset += 3;
  }
  const recipe = preview(mood, seed, palette);
  const raw = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes.subarray(offset));
  const fields = raw || flags & CUSTOM_MESSAGE ? raw.split("\0") : [];
  const to = flags & HAS_TO ? fields.shift() : "";
  const from = flags & HAS_FROM ? fields.shift() : "";
  const message = flags & CUSTOM_MESSAGE ? fields.shift() : recipe.cardSuggestion;
  if (fields.length) throw Error("Unexpected card data");
  return { recipe, card: cardSchema.parse({ to, from, message, theme }) };
}
function encode(data: unknown) {
  return base64url(new TextEncoder().encode(JSON.stringify(data)));
}
function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
function decode(value: string) {
  const raw = atob(value.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
export function readFragment(hash: string): Gift {
  if (hash.startsWith("#3")) {
    if (hash.length > 2048 || !/^#3[\w-]+$/.test(hash)) throw Error("Invalid link");
    return readShortLink(decode(hash.slice(2)));
  }
  const styled = hash.startsWith("#v2=");
  const compact = styled || hash.startsWith("#v1=");
  if ((!compact && !hash.startsWith("#r=")) || hash.length > 64000) throw Error("Invalid link");
  const data = JSON.parse(new TextDecoder().decode(decode(hash.slice(compact ? 4 : 3))));
  if (compact) {
    const [seed, mood, colors, card] = z
      .tuple([
        seedSchema,
        z.enum(moods),
        z
          .array(z.string().regex(/^#[0-9a-f]{6}$/i))
          .min(styled ? 5 : 3)
          .max(6),
        cardSchema,
      ])
      .parse(data);
    return { recipe: styled ? preview(mood, seed, colors) : mockRecipe(seed, { mood, colors }), card };
  }
  return { recipe: validateRecipe(data.recipe), card: cardSchema.parse(data.card) };
}
