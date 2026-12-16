import { describe, expect, it, vi } from "vitest";
import { mulberry32 } from "../lib/flower/prng";
import { fingerprint, insertUniqueRecipe } from "../lib/recipe/fingerprint";
import { mockRecipe } from "../lib/recipe/mock";
import { MAX_SEED, validateRecipe } from "../lib/recipe/schema";

const sample = mockRecipe(42);
const bloom = sample.flowers[0];

describe("recipe v1", () => {
  it("clamps numeric ranges and reserves a bloom per variety without mutating input", () => {
    const input = {
      ...sample,
      seed: 2 ** 32,
      flowers: Array(5).fill({
        ...bloom,
        count: 10,
        glow: -1,
        stemHeight: 2,
        petals: {
          ...bloom.petals,
          count: 30,
          layers: 0,
          length: 0,
          width: -1,
          curl: -2,
          twist: 3,
          openness: 0,
        },
        center: { kind: "disc", size: 2 },
      }),
      extras: { sparkles: false, butterflies: 9 },
      foliage: { ...sample.foliage, count: -1 },
    };
    const result = validateRecipe(input);
    expect(result).toMatchObject({ seed: MAX_SEED, extras: { butterflies: 3 }, foliage: { count: 0 } });
    expect(result.flowers.map((f) => f.count)).toEqual([7, 5, 1, 1, 1]);
    expect(result.flowers[0]).toMatchObject({
      glow: 0,
      stemHeight: 1.4,
      center: { size: 1 },
      petals: { count: 24, layers: 1, length: 0.3, width: 0.2, curl: -1, twist: 1, openness: 0.1 },
    });
    expect(input.flowers[0].count).toBe(10);
  });

  it.each([
    { seed: "3" },
    { seed: -0.5 },
    { seed: NaN },
    { seed: Infinity },
    { version: 2 },
    { extra: true },
    { mood: "sad" },
    { title: "a".repeat(41) },
    { cardSuggestion: "x".repeat(141) },
    { wrap: undefined },
    { palette: ["#abcdef", "#abcdef", "#xyzxyz"] },
    { palette: [] },
    { palette: Array(7).fill("#abcdef") },
    { flowers: [] },
    { flowers: Array(6).fill(bloom) },
    { flowers: [{ ...bloom, count: 1.5 }] },
    { flowers: [{ ...bloom, center: null }] },
    { extras: { sparkles: 1, butterflies: 0 } },
  ])("rejects invalid input %#", (patch) => {
    expect(() => validateRecipe({ ...sample, ...patch })).toThrow();
  });
});

it("reproduces the mulberry32 reference sequence", () => {
  const random = mulberry32(1);
  expect([random(), random(), random()]).toEqual([
    0.6270739405881613, 0.002735721180215478, 0.5274470399599522,
  ]);
});

it("replays hints and generates both ordinary and impossible flowers across seeds", () => {
  const hints = { mood: "calm" as const, colors: ["#123456"] };
  const variants = new Set<boolean>();
  for (let seed = 0; seed < 100; seed++) {
    const recipe = mockRecipe(seed, hints);
    expect(recipe).toEqual(mockRecipe(seed, hints));
    expect(recipe.mood).toBe("calm");
    expect(recipe.palette[0]).toBe("#123456");
    expect(recipe.flowers.reduce((n, f) => n + f.count, 0)).toBeLessThanOrEqual(15);
    variants.add(
      recipe.flowers.some(
        (f) =>
          f.base === "lily" &&
          f.petals.shape === "heart" &&
          f.petals.layers === 3 &&
          f.center.kind === "pearl" &&
          f.glow > 0.3,
      ),
    );
  }
  expect(variants.size).toBe(2);
});

describe("fingerprints", () => {
  it("ignores prose, key order and sub-cent precision but preserves seed and array order", () => {
    const original = { ...sample, flowers: [{ ...bloom, glow: 0.421 }] };
    const hash = fingerprint(original);
    const { petals, ...rest } = bloom;
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(
      fingerprint({
        ...original,
        title: "Other",
        cardSuggestion: "Other",
        flowers: [{ petals, ...rest, glow: 0.424 }],
      }),
    ).toBe(hash);
    expect(fingerprint({ ...original, seed: 43 })).not.toBe(hash);
    expect(fingerprint({ ...original, palette: [...original.palette].reverse() })).not.toBe(hash);
    expect(fingerprint({ ...original, flowers: [{ ...bloom, glow: 0.426 }] })).not.toBe(hash);
  });

  it("recomputes on collision, wrapping the uint32 seed", async () => {
    const inserted = await insertUniqueRecipe({ ...sample, seed: MAX_SEED }, async (candidate, hash) => {
      expect(hash).toBe(fingerprint(candidate));
      return candidate.seed === 0;
    });
    expect(inserted.seed).toBe(0);
  });

  it("stops after three attempts and propagates unrelated failures", async () => {
    const conflict = vi.fn(async () => false);
    await expect(insertUniqueRecipe(sample, conflict)).rejects.toThrow("collision");
    expect(conflict).toHaveBeenCalledTimes(3);
    const failure = vi.fn(async () => {
      throw new Error("offline");
    });
    await expect(insertUniqueRecipe(sample, failure)).rejects.toThrow("offline");
    expect(failure).toHaveBeenCalledTimes(1);
  });
});
