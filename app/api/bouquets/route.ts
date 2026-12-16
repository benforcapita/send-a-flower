import { api, session, key, Problem } from "@/lib/api";
import { store } from "@/lib/db/store";
import { validateRecipe } from "@/lib/recipe/schema";
import { insertUniqueRecipe } from "@/lib/recipe/fingerprint";
import { cardSchema } from "@/lib/card";

export function POST(req: Request) {
  return api(async () => {
    const body = await req.json();
    const id = key.parse(body?.id),
      sender = await session(),
      db = store();
    if (!(await db.paid(id, sender))) throw new Problem("Payment required", 402);
    const card = cardSchema.parse(body.card);
    const recipe = await insertUniqueRecipe(validateRecipe(body.recipe), (candidate, hash) =>
      db.save(id, { recipe: candidate, card, sender, ready: false, photo: false }, hash),
    );
    return { id, recipe };
  });
}
