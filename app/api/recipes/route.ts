import { randomInt } from "node:crypto";
import { z } from "zod";
import { api, Problem, session } from "@/lib/api";
import { generate } from "@/lib/recipe/claude";
import { moods } from "@/lib/recipe/schema";
import { fingerprint } from "@/lib/recipe/fingerprint";

const input = z.strictObject({
  mood: z.enum(moods),
  hints: z.string().max(180).optional(),
  colors: z
    .array(z.string().regex(/^#[a-f0-9]{6}$/i))
    .max(3)
    .optional(),
});
const counters = new Map<string, { expires: number; count: number }>();
function limit(key: string, max: number) {
  const now = Date.now();
  for (const [id, entry] of counters) if (now >= entry.expires) counters.delete(id);
  const current = counters.get(key) ?? { expires: now + 60000, count: 0 };
  counters.set(key, current);
  if (++current.count > max)
    throw new Problem("Please wait a minute before growing another bouquet.", 429);
}
export function POST(req: Request) {
  return api(async () => {
    limit("ip:" + (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local"), 40);
    limit(await session(), 12);
    const { mood, hints, colors } = input.parse(await req.json());
    const recipe = await generate(randomInt(2 ** 32), { mood, text: hints, colors });
    return { recipe, fingerprint: fingerprint(recipe) };
  });
}
