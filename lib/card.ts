import { z } from "zod";
import { validateRecipe, moods, seedSchema, type BouquetRecipe } from "./recipe/schema";
import { mockRecipe } from "./recipe/mock";
import { preview } from "./recipe/preview";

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
// Keep v1 links on the original generator; v2 uses the mood-specific designs.
export function demoFragment({ recipe, card }: Gift) {
  return "#v2=" + encode([recipe.seed, recipe.mood, recipe.palette, cardSchema.parse(card)]);
}
function encode(data: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export function readFragment(hash: string): Gift {
  const styled = hash.startsWith("#v2=");
  const compact = styled || hash.startsWith("#v1=");
  if ((!compact && !hash.startsWith("#r=")) || hash.length > 64000) throw Error("Invalid link");
  const raw = atob(
    hash
      .slice(compact ? 4 : 3)
      .replaceAll("-", "+")
      .replaceAll("_", "/"),
  );
  const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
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
