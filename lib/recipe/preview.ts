import { mockRecipe } from "./mock";
import type { BouquetRecipe, FlowerSpec } from "./schema";

const palettes = {
  joyful: ["#f24251", "#ff9885", "#ffb11d", "#fff6d8", "#ed4161"],
  calm: ["#407aae", "#90d4fe", "#e7bdff", "#ffffff", "#407aae"],
  romantic: ["#b50737", "#fc5b81", "#ff99b3", "#fff4ea", "#d01f51"],
  playful: ["#db3691", "#ff87d5", "#ff841f", "#fff14c", "#8d58e0"],
  mysterious: ["#532593", "#b579ff", "#5995da", "#f5daff", "#532593"],
  grateful: ["#da5c20", "#ffb368", "#fbb022", "#fff6cf", "#c64636"],
};
export function preview(mood: BouquetRecipe["mood"]): BouquetRecipe {
  const recipe = mockRecipe(62, { mood });
  const palette = palettes[mood];
  function flower(
    base: FlowerSpec["base"],
    count: number,
    inner: string,
    tip: string,
    height: number,
  ): FlowerSpec {
    const daisy = base === "daisy",
      rose = base === "rose";
    return {
      name: base,
      base,
      count,
      stemHeight: height,
      glow: 0,
      petals: {
        count: daisy ? 14 : 9,
        layers: daisy ? 1 : rose ? 4 : 2,
        shape: rose ? "heart" : "round",
        length: daisy ? 0.85 : 0.75,
        width: daisy ? 0.29 : 0.62,
        curl: rose ? -0.46 : -0.18,
        twist: 0.38,
        openness: daisy ? 0.94 : rose ? 0.84 : 0.89,
      },
      colors: { base: inner, tip, center: daisy ? "#ee9407" : "#ffbd28" },
      center: { kind: rose ? "none" : "disc", size: daisy ? 0.64 : 0.48 },
    };
  }
  return {
    ...recipe,
    palette,
    flowers: [
      flower("rose", 3, palette[0], palette[1], 1.22),
      flower("daisy", 4, "#ffd46f", palette[3], 1.1),
      flower("peony", 3, palette[0], palette[0], 1.06),
      flower("daisy", 3, "#ef7328", palette[2], 0.98),
      flower("rose", 2, palette[0], palette[1], 0.9),
    ],
    foliage: { count: 9, color: "#538659", kind: "eucalyptus" },
    wrap: { style: "paper", color: "#ffdeaf", ribbon: palette[4] },
    extras: { sparkles: false, butterflies: 0 },
  };
}
