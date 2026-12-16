import { expect, it } from "vitest";
import { InstancedMesh, Mesh } from "three";
import { createHash } from "node:crypto";
import { buildBouquet } from "../lib/flower/bouquet";
import { mockRecipe } from "../lib/recipe/mock";
import { preview, growMood } from "../lib/recipe/preview";
import { demoFragment, fragment, readFragment } from "../lib/card";
import { moods, validateRecipe, type BouquetRecipe } from "../lib/recipe/schema";

function measure(recipe: BouquetRecipe) {
  const group = buildBouquet(recipe);
  group.updateMatrixWorld();
  const hash = createHash("sha256");
  let meshes = 0,
    triangles = 0;
  group.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    meshes++;
    const g = node.geometry;
    triangles +=
      ((g.index?.count ?? g.attributes.position.count) / 3) *
      (node instanceof InstancedMesh ? node.count : 1);
    hash.update(JSON.stringify(node.matrixWorld.elements));
    hash.update(Buffer.from(g.attributes.position.array.buffer));
    if (node instanceof InstancedMesh) hash.update(Buffer.from(node.instanceMatrix.array.buffer));
  });
  return { meshes, triangles, hash: hash.digest("hex") };
}
it("replays geometry and instance matrices, not just object counts", () => {
  const recipe = preview("joyful");
  const a = measure(recipe);
  expect(a.meshes).toBeGreaterThan(0);
  expect(measure(recipe)).toEqual(a);
  expect(measure({ ...recipe, seed: recipe.seed + 1 }).hash).not.toBe(a.hash);
});
it("keeps maximum recipes below the triangle budget", () => {
  const r = preview("joyful");
  r.extras = { butterflies: 3, sparkles: true };
  r.foliage.kind = "fern";
  r.foliage.count = 10;
  for (const f of r.flowers) {
    f.petals.count = 24;
    f.petals.layers = 4;
    f.center.kind = "stamens";
  }
  const { triangles } = measure(r);
  console.log("Maximal bouquet:", triangles, "triangles");
  expect(triangles + 2).toBeLessThanOrEqual(60000);
});
it("round trips a Unicode card and excludes extra data", () => {
  const gift = {
    recipe: mockRecipe(5),
    card: { theme: "hand" as const, to: "בן", from: "A", message: "<b>שלום 🌸</b>" },
  };
  const extra = { ...gift, photo: "not in fragment" };
  expect(readFragment(fragment(extra))).toEqual(gift);
});

it("changes geometry for every mood and reconstructs the same designs from share links", () => {
  const card = { theme: "hand" as const, to: "Ben", from: "A", message: "Hi" };
  const models = moods.map((mood) => {
    const recipe = growMood(mood, 62, "pink blue");
    expect(validateRecipe(recipe)).toEqual(recipe);
    expect(readFragment(demoFragment({ recipe, card }))).toEqual({ recipe, card });
    return measure(recipe).hash;
  });
  expect(new Set(models).size).toBe(moods.length);
  const original = mockRecipe(17, { mood: "calm" });
  const legacy =
    "#v1=" + Buffer.from(JSON.stringify([17, "calm", original.palette, card])).toString("base64url");
  expect(readFragment(legacy).recipe).toEqual(original);
});

it("keeps v2 links readable and shortens suggested and personalized cards", () => {
  const origin = "https://send-a-flower.vercel.app/";
  const recipe = preview("joyful", 3123456789);
  for (const card of [
    { to: "", from: "", message: recipe.cardSuggestion, theme: "hand" },
    { to: "Maya", from: "Ben", message: "Happy birthday!", theme: "serif" },
    { to: "", from: "בן", message: "", theme: "sans" },
    { to: "מיכל", from: "", message: "שלום 🌸\n❤️", theme: "hand" },
  ] as const) {
    const legacy =
      "#v2=" +
      Buffer.from(JSON.stringify([recipe.seed, recipe.mood, recipe.palette, card])).toString(
        "base64url",
      );
    const short = demoFragment({ recipe, card });
    expect(readFragment(legacy)).toEqual({ recipe, card });
    expect(readFragment(short)).toEqual({ recipe, card });
    expect(short.length).toBeLessThan(legacy.length / 3);
    console.log("URL characters:", (origin + legacy).length, "->", (origin + short).length);
  }
});

it("handles maximum-length Unicode text, seed and custom colors", () => {
  const recipe = growMood("playful", 0xffffffff, "white pink orange");
  const card = {
    to: "花".repeat(60),
    from: "א".repeat(60),
    message: "花".repeat(280),
    theme: "sans" as const,
  };
  expect(readFragment(demoFragment({ recipe, card }))).toEqual({ recipe, card });
});

it("rejects malformed short links", () => {
  for (const hash of ["#3", "#3abcd", "#3AAAAAP8A", "#3AAAAAAAB", "#3AAA!!!"]) {
    expect(() => readFragment(hash)).toThrow();
  }
});
