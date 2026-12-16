"use client";
import { lazy, Suspense, useEffect, useState } from "react";
import { Maximize2, Minimize2, Rotate3D, Pause, Play, Sticker as StickerIcon } from "lucide-react";
import type { Texture } from "three";
import type { BouquetRecipe } from "@/lib/recipe/schema";

const Canvas = lazy(() => import("./Canvas"));
export default function Stage({
  recipe,
  photo,
  preview = true,
  poster,
  showSticker = false,
}: {
  recipe: BouquetRecipe;
  photo?: Texture;
  preview?: boolean;
  poster?: string;
  showSticker?: boolean;
}) {
  const [sticker, setSticker] = useState(false);
  const displayingSticker = showSticker && sticker;
  const [full, expand] = useState(false);
  const [paused, pause] = useState(false);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", escape);
    pause(matchMedia("(prefers-reduced-motion: reduce)").matches);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  return (
    <section className={`stage ${full ? "full" : ""}`}>
      {showSticker ? (
        <div className="live modes">
          <button aria-pressed={!sticker} onClick={() => setSticker(false)}>
            <Rotate3D />
            3D
          </button>
          <button aria-pressed={sticker} onClick={() => setSticker(true)}>
            <StickerIcon />
            Sticker
          </button>
        </div>
      ) : (
        <span className="live">
          <i />
          {preview ? "Live preview" : recipe.title}
        </span>
      )}
      <button
        className="circle expand"
        aria-label={full ? "Exit full screen" : "Full screen"}
        onClick={() => expand(!full)}
      >
        {full ? <Minimize2 /> : <Maximize2 />}
      </button>
      <div className="stars" aria-hidden>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <i key={i} />
        ))}
      </div>
      {displayingSticker ? (
        <div className="sticker">
          <div className="sticker-art">
            <Suspense>
              <Canvas recipe={recipe} paused={paused} stickerPreview />
            </Suspense>
          </div>
          <div className="sticker-info">
            <h2>Sticker preview</h2>
            <p>Download your sticker on the Share step.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="model">
            <Suspense fallback={poster ? <img src={poster} alt={recipe.title} /> : null}>
              <Canvas recipe={recipe} paused={paused} photo={photo} />
            </Suspense>
          </div>
          <span className="rotate">
            <Rotate3D /> Drag to rotate
          </span>
        </>
      )}
      <button
        className="circle play"
        aria-label={paused ? "Play" : "Pause"}
        onClick={() => pause(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </section>
  );
}
