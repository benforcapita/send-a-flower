import { createHash } from "node:crypto";
import type { BouquetRecipe } from "./schema";

export function fingerprint(recipe: BouquetRecipe): string {
  const { title, cardSuggestion, ...design } = recipe;
  const canonical = JSON.stringify(design, (_, value: unknown) => {
    if (typeof value === "number") return Math.round(value * 100) / 100;
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  });
  return createHash("sha256").update(canonical).digest("hex");
}

// Only a unique fingerprint conflict should return false; other errors propagate.
export async function insertUniqueRecipe(
  recipe: BouquetRecipe,
  tryInsert: (candidate: BouquetRecipe, hash: string) => Promise<boolean>,
): Promise<BouquetRecipe> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const candidate = { ...recipe, seed: (recipe.seed + attempt) >>> 0 };
    if (await tryInsert(candidate, fingerprint(candidate))) return candidate;
  }
  throw new Error("Recipe fingerprint collision after 3 attempts");
}
