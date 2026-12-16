import { z } from "zod";

export const MAX_SEED = 0xffffffff;
export const MAX_FLOWERS = 15;
export const moods = ["joyful", "calm", "romantic", "playful", "mysterious", "grateful"] as const;
export const bases = ["rose", "tulip", "daisy", "lily", "peony", "star", "bell", "orb"] as const;
export const shapes = ["round", "pointed", "heart", "spiky", "ruffled"] as const;
export const centers = ["disc", "stamens", "pearl", "none"] as const;
export const foliageKinds = ["fern", "eucalyptus", "grass", "none"] as const;
export const wrapStyles = ["paper", "cone", "ribbon"] as const;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export type Hex = string;

function bounded(min: number, max: number, integer = false) {
  const number = (integer ? z.number().refine(Number.isInteger) : z.number())
    .overwrite((n) => Math.min(max, Math.max(min, n)))
    .min(min)
    .max(max);
  return integer ? number.int() : number;
}

const flower = z.strictObject({
  name: z.string().max(30),
  base: z.enum(bases),
  count: bounded(1, 7, true),
  petals: z.strictObject({
    count: bounded(3, 24, true),
    layers: bounded(1, 4, true),
    shape: z.enum(shapes),
    length: bounded(0.3, 1),
    width: bounded(0.2, 1),
    curl: bounded(-1, 1),
    twist: bounded(0, 1),
    openness: bounded(0.1, 1),
  }),
  colors: z.strictObject({ base: hex, tip: hex, center: hex }),
  center: z.strictObject({ kind: z.enum(centers), size: bounded(0, 1) }),
  glow: bounded(0, 1),
  stemHeight: bounded(0.6, 1.4),
});

export const seedSchema = bounded(0, MAX_SEED, true);

export const recipe = z.strictObject({
  version: z.literal(1),
  seed: seedSchema,
  title: z.string().max(40),
  mood: z.enum(moods),
  palette: z.array(hex).min(3).max(6),
  flowers: z.array(flower).min(1).max(5),
  foliage: z.strictObject({
    kind: z.enum(foliageKinds),
    count: bounded(0, 10, true),
    color: hex,
  }),
  wrap: z.strictObject({ style: z.enum(wrapStyles), color: hex, ribbon: hex }),
  extras: z.strictObject({ sparkles: z.boolean(), butterflies: bounded(0, 3, true) }),
  cardSuggestion: z.string().max(140),
});

export type FlowerSpec = z.infer<typeof flower>;
export type BouquetRecipe = z.infer<typeof recipe>;
export const recipeJsonSchema = z.toJSONSchema(recipe);

export function validateRecipe(input: unknown): BouquetRecipe {
  const result = recipe.parse(input);
  let remaining = MAX_FLOWERS;
  for (const [index, spec] of result.flowers.entries()) {
    // Reserve one bloom per remaining variety before clamping this count.
    const reserved = result.flowers.length - index - 1;
    spec.count = Math.min(spec.count, remaining - reserved);
    remaining -= spec.count;
  }
  return result;
}
