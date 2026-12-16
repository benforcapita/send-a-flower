import { Color, WebGLRenderer, type Texture } from "three";
import { studio } from "../flower/scene";
import type { BouquetRecipe } from "../recipe/schema";
import { mux } from "./webpMux";

export const needsServer = () =>
  /^((?!chrome|android|chromium).)*safari/i.test(navigator.userAgent) ||
  document.createElement("canvas").toDataURL("image/webp").startsWith("data:image/png");
export function serverFallback(): never {
  throw Error(
    "This browser needs server WebP encoding, which is not available yet. Try Chrome on desktop.",
  );
}
export async function renderAssets(recipe: BouquetRecipe, photo?: Texture, signal?: AbortSignal) {
  const fallback = needsServer();
  if (fallback && process.env.NEXT_PUBLIC_FLOWER_DEMO !== "1") return serverFallback();
  const encoder = fallback ? await import("@jsquash/webp/encode.js") : null;
  const buffer = encoder ? document.createElement("canvas") : null;
  if (buffer) buffer.width = buffer.height = 512;
  const ctx = buffer?.getContext("2d", { willReadFrequently: true });
  signal?.throwIfAborted();
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  const model = studio(recipe, photo);
  function draw(turn: number) {
    model.pose(turn * 2 * Math.PI, turn * 6 * Math.PI);
    renderer.render(model.scene, model.camera);
  }
  const blob = async (type: string, q = 0.8) => {
    if (encoder && ctx && type === "image/webp") {
      ctx.clearRect(0, 0, 512, 512);
      ctx.drawImage(renderer.domElement, 0, 0);
      const encoded = await encoder.default(ctx.getImageData(0, 0, 512, 512), {
        quality: q * 100,
        method: 2,
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
      return new Blob([encoded], { type });
    }
    return new Promise<Blob>((resolve, reject) =>
      renderer.domElement.toBlob(
        (b) => (b?.type === type ? resolve(b) : reject(Error("Image encoding unavailable"))),
        type,
        q,
      ),
    );
  };
  try {
    renderer.setSize(512, 512);
    model.resize(1);
    draw(0);
    let still = await blob("image/webp", 0.8);
    for (let q = 7; still.size > 100000 && q >= 0; q--) still = await blob("image/webp", q / 10);
    if (still.size > 100000) throw Error("Still image exceeds 100 KB");
    let sticker: Blob | undefined;
    outer: for (const count of [24, 16]) {
      for (let q = 8; q >= (count === 24 ? 3 : 0); q--) {
        const frames: Uint8Array[] = [];
        let bytes = 0;
        for (let i = 0; i < count; i++) {
          signal?.throwIfAborted();
          draw(i / count);
          const frame = await blob("image/webp", q / 10);
          frames.push(new Uint8Array(await frame.arrayBuffer()));
          bytes += frame.size;
          if (bytes > 500000) break;
        }
        if (frames.length !== count) continue;
        const data = mux(frames);
        if (data.length <= 500000) {
          sticker = new Blob([data], { type: "image/webp" });
          break outer;
        }
      }
    }
    if (!sticker) throw Error("Animation exceeds 500 KB. Try a smaller bouquet.");
    renderer.setSize(1200, 630);
    model.resize(1200 / 630);
    model.scene.background = new Color("#ffe4da").lerp(new Color(recipe.palette[0]), 0.18);
    draw(0);
    return { sticker_webp: sticker, static_webp: still, og_png: await blob("image/png") };
  } finally {
    model.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
