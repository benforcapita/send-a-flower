import { mulberry32 } from "../flower/prng";
import {
  bases,
  centers,
  foliageKinds,
  moods,
  seedSchema,
  shapes,
  validateRecipe,
  wrapStyles,
  type BouquetRecipe,
  type FlowerSpec,
  type Hex,
} from "./schema";

export interface RecipeHints {
  mood?: BouquetRecipe["mood"];
  colors?: Hex[];
  text?: string;
}
const colors: Record<string, string> = {
  pink: "#ff82aa",
  red: "#de3244",
  orange: "#ff822c",
  purple: "#9457db",
  blue: "#6f99ff",
  white: "#fffaf0",
  yellow: "#ffcb38",
  green: "#9abf70",
  peach: "#ffa17e",
  lavender: "#b69afc",
};

const themes = {
  joyful: ["Sun Parade", "A little sunshine for you.", "#ffad20", "#ff6550", "#ffed98"],
  calm: ["Still Water", "A quiet moment, just for you.", "#b3dded", "#5477ac", "#eaf9f1"],
  romantic: ["Blush Hour", "I keep finding new reasons to love you.", "#b92752", "#ff95a9", "#ffe0d4"],
  playful: ["Candy Orchard", "You make ordinary days fun.", "#ff579f", "#78dfca", "#ffcf41"],
  mysterious: ["Midnight Tide", "Some things feel like magic.", "#462887", "#938aff", "#73ece4"],
  grateful: ["Honey Light", "Thank you for being there.", "#ed894f", "#f4cb76", "#ffeed8"],
} as const;

export function mockRecipe(seed: number, hints: RecipeHints = {}): BouquetRecipe {
  seed = seedSchema.parse(seed);
  const random = mulberry32(seed);
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const pick = <T>(items: readonly T[]) => items[int(0, items.length - 1)];
  const mood = hints.mood ?? pick(moods);
  const [title, cardSuggestion, ...defaults] = themes[mood];
  const matches = hints.text?.toLowerCase().match(/[a-z]+/g) ?? [];
  const named = matches.filter((c) => Object.hasOwn(colors, c)).map((c) => colors[c]);
  const requested = hints.text ? [...(hints.colors ?? []), ...named].slice(0, 3) : (hints.colors ?? []);
  const palette = [...new Set([...requested, ...defaults])];
  const hybrid = random() < 0.35;
  const flowers = Array.from({ length: int(3, 5) }, (_, i): FlowerSpec => {
    const moon = hybrid && i === 0;
    const base = moon ? "lily" : pick(bases);
    return {
      name: moon ? "Moonheart Lily" : `${pick(["Dawn", "Silk", "Honey", "Cloud"])} ${base}`,
      base,
      count: int(2, 4),
      petals: {
        count: int(5, 16),
        layers: moon ? 3 : int(1, 3),
        shape: moon ? "heart" : pick(shapes),
        length: int(45, 95) / 100,
        width: int(30, 72) / 100,
        curl: int(-55, 35) / 100,
        twist: random(),
        openness: int(68, 100) / 100,
      },
      colors: {
        base: palette[i % palette.length],
        tip: palette[(i + 1) % palette.length],
        center: pick(palette),
      },
      center: { kind: moon ? "pearl" : pick(centers), size: int(20, 60) / 100 },
      glow: moon ? 0.8 : random() * 0.3,
      stemHeight: int(60, 140) / 100,
    };
  });
  const kind = pick(foliageKinds);
  return validateRecipe({
    version: 1,
    seed,
    title,
    mood,
    palette,
    flowers,
    cardSuggestion,
    foliage: { kind, count: kind === "none" ? 0 : int(3, 10), color: "#468168" },
    wrap: { style: pick(wrapStyles), color: "#fff1dc", ribbon: pick(palette) },
    extras: { sparkles: hybrid || random() < 0.4, butterflies: int(0, 3) },
  } satisfies BouquetRecipe);
}
