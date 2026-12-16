import { expect, it } from "vitest";
import { InstancedMesh, Mesh } from "three";
import { createHash } from "node:crypto";
import { buildBouquet } from "../lib/flower/bouquet";
import { mockRecipe } from "../lib/recipe/mock";
import { preview } from "../lib/recipe/preview";
import { fragment, readFragment } from "../lib/card";
import type { BouquetRecipe } from "../lib/recipe/schema";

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
