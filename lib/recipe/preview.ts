import { mockRecipe } from "./mock";
import { mulberry32 } from "../flower/prng";
import type { BouquetRecipe, FlowerSpec } from "./schema";

export const palettes = {
  joyful: ["#f24251", "#ff9885", "#ffb11d", "#fff6d8", "#ed4161"],
  calm: ["#407aae", "#90d4fe", "#e7bdff", "#ffffff", "#407aae"],
  romantic: ["#b50737", "#fc5b81", "#ff99b3", "#fff4ea", "#d01f51"],
  playful: ["#db3691", "#ff87d5", "#ff841f", "#fff14c", "#8d58e0"],
  mysterious: ["#532593", "#b579ff", "#5995da", "#f5daff", "#532593"],
  grateful: ["#da5c20", "#ffb368", "#fbb022", "#fff6cf", "#c64636"],
};
type Mood = BouquetRecipe["mood"];
type Bloom = [FlowerSpec["base"], number, number, number, number];
type Design = {
  blooms: Bloom[];
  greens: BouquetRecipe["foliage"]["kind"];
  wrap: BouquetRecipe["wrap"]["style"];
  paper: string;
};
// Each row describes the flower family, stem count, two palette slots and height.
const designs: Record<Mood, Design> = {
  joyful: {
    blooms: [
      ["rose", 3, 0, 1, 1.22],
      ["daisy", 4, 2, 3, 1.1],
      ["peony", 3, 0, 0, 1.06],
      ["daisy", 3, 0, 2, 0.98],
      ["rose", 2, 0, 1, 0.9],
    ],
    greens: "eucalyptus",
    wrap: "paper",
    paper: "#ffdeaf",
  },
  calm: {
    blooms: [
      ["lily", 3, 0, 3, 1.37],
      ["tulip", 4, 0, 1, 1.18],
      ["bell", 3, 2, 3, 0.84],
    ],
    greens: "grass",
    wrap: "cone",
    paper: "#d2e8ee",
  },
  romantic: {
    blooms: [
      ["rose", 5, 0, 1, 1.29],
      ["peony", 4, 1, 3, 1.1],
      ["rose", 4, 0, 2, 0.85],
    ],
    greens: "eucalyptus",
    wrap: "paper",
    paper: "#ffe0df",
  },
  playful: {
    blooms: [
      ["orb", 3, 4, 1, 1.38],
      ["star", 4, 2, 3, 1.2],
      ["daisy", 3, 1, 4, 0.98],
      ["orb", 2, 0, 1, 0.7],
    ],
    greens: "grass",
    wrap: "ribbon",
    paper: "#ffefce",
  },
  mysterious: {
    blooms: [
      ["star", 3, 0, 1, 1.4],
      ["bell", 3, 0, 2, 1.22],
      ["lily", 3, 1, 3, 0.89],
    ],
    greens: "fern",
    wrap: "cone",
    paper: "#494369",
  },
  grateful: {
    blooms: [
      ["daisy", 4, 0, 2, 1.3],
      ["tulip", 3, 0, 1, 1.15],
      ["peony", 4, 2, 3, 0.92],
    ],
    greens: "fern",
    wrap: "paper",
    paper: "#eac58f",
  },
};

export function preview(mood: Mood, seed = 62, colors = palettes[mood]): BouquetRecipe {
  const recipe = mockRecipe(seed, { mood });
  const palette = [...colors];
  const design = designs[mood];
  const random = mulberry32(seed);
  function flower(
    base: FlowerSpec["base"],
    count: number,
    inner: string,
    tip: string,
    height: number,
  ): FlowerSpec {
    const daisy = base === "daisy",
      rose = base === "rose";
    const special: Partial<Record<FlowerSpec["base"], Partial<FlowerSpec["petals"]>>> = {
      lily: { count: 6, layers: 1, shape: "pointed", width: 0.57, curl: -0.48, openness: 0.82 },
      tulip: { count: 5, layers: 2, width: 0.67, curl: -0.16, openness: 0.55 },
      bell: { count: 7, layers: 1, shape: "ruffled", width: 0.58, curl: -0.29, openness: 0.65 },
      orb: { count: 12, layers: 3, shape: "heart", width: 0.49, curl: -0.44, openness: 0.82 },
      star: {
        count: mood === "playful" ? 5 : 8,
        layers: 2,
        shape: mood === "playful" ? "heart" : "spiky",
        width: 0.61,
        curl: -0.38,
        openness: 1,
      },
      peony: { layers: 3, shape: "ruffled", width: 0.68 },
    };
    const sunflower = daisy && mood === "grateful";
    const center = rose
      ? "none"
      : base === "lily"
        ? "stamens"
        : base === "star" || base === "bell"
          ? "pearl"
          : "disc";
    return {
      name: base,
      base,
      count,
      stemHeight: height,
      glow: mood === "mysterious" ? 0.75 : 0,
      petals: {
        count: sunflower ? 21 : daisy ? 14 : 9,
        layers: daisy ? 1 : rose ? 4 : 2,
        shape: rose ? "heart" : "round",
        length: daisy ? 0.85 : 0.75,
        width: daisy ? 0.29 : 0.62,
        curl: rose ? -0.46 : -0.18,
        twist: 0.24 + random() * 0.36,
        openness: daisy ? 0.94 : rose ? 0.84 : 0.89,
        ...special[base],
      },
      colors: {
        base: inner,
        tip,
        center: sunflower ? "#793912" : center === "pearl" ? "#fff3fb" : daisy ? "#ee9407" : "#ffbd28",
      },
      center: { kind: center, size: sunflower ? 1 : daisy ? 0.64 : 0.48 },
    };
  }
  return {
    ...recipe,
    palette,
    flowers: design.blooms.map(([base, count, from, to, height]) =>
      flower(base, count, palette[from], palette[to], height),
    ),
    foliage: {
      count: mood === "calm" ? 6 : 9,
      color: mood === "mysterious" ? "#447266" : "#538659",
      kind: design.greens,
    },
    wrap: { style: design.wrap, color: design.paper, ribbon: palette[4] },
    extras: { sparkles: mood === "mysterious", butterflies: mood === "playful" ? 2 : 0 },
  };
}

export function growMood(mood: Mood, seed: number, text: string) {
  const hinted = mockRecipe(seed, { mood, text });
  const defaults = mockRecipe(seed, { mood });
  const palette = palettes[mood].slice();
  const overrides = hinted.palette.filter((color) => !defaults.palette.includes(color));
  overrides.forEach((color, i) => {
    palette[i] = color;
  });
  return preview(mood, seed, palette);
}
