import sharp from "sharp";
import { it, expect } from "vitest";
import { mux } from "../lib/sticker/webpMux";

it("decodes both lossy+alpha and lossless chunks as independent timed frames", async () => {
  const frames = await Promise.all(
    [true, false].map((lossless) =>
      sharp({
        create: {
          width: 32,
          height: 32,
          channels: 4,
          background: { r: lossless ? 255 : 0, g: 0, b: 0, alpha: 0.5 },
        },
      })
        .webp({ lossless })
        .toBuffer(),
    ),
  );
  const image = sharp(mux(frames, 32), { animated: true });
  expect(await image.metadata()).toMatchObject({
    pages: 2,
    pageHeight: 32,
    delay: [100, 100],
    hasAlpha: true,
    loop: 0,
  });
  const pixels = await image.raw().toBuffer();
  expect(pixels[0]).toBe(255);
  expect(pixels[32 * 32 * 4]).toBeLessThan(5);
  expect(pixels[32 * 32 * 4 + 3]).toBeCloseTo(128, 0);
});
