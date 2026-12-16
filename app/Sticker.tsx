"use client";
import { useState, useEffect } from "react";
import { Download, LoaderCircle, Share2 } from "lucide-react";
import type { BouquetRecipe } from "@/lib/recipe/schema";

export default function Sticker({
  recipe,
  onReady,
  source,
}: {
  recipe: BouquetRecipe;
  onReady?: (file: File) => void;
  source?: Blob;
}) {
  const [asset, setAsset] = useState<{ url: string; file: File }>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";
    setAsset(undefined);
    setError("");
    const load = async () => {
      const blob =
        source ??
        (await (await import("@/lib/sticker/render")).renderAssets(recipe, undefined, controller.signal))
          .sticker_webp;
      if (controller.signal.aborted) return;
      const file = new File([blob], "sticker.webp", { type: "image/webp" });
      objectUrl = URL.createObjectURL(file);
      setAsset({ url: objectUrl, file });
      onReady?.(file);
    };
    load().catch(() => {
      if (!controller.signal.aborted)
        setError("Sticker export unavailable. Try another bouquet or browser.");
    });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [recipe, onReady, source]);
  async function share(file: File) {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError("Could not share. Download the sticker instead.");
    }
  }
  return (
    <section className="sticker" aria-label="Animated sticker">
      <div className="sticker-art">
        {asset ? <img src={asset.url} alt="Animated bouquet sticker" /> : !error && <LoaderCircle />}
      </div>
      <div className="sticker-info">
        <h2>Animated sticker</h2>
        {asset ? (
          <>
            <p>WebP &middot; 512 &times; 512 &middot; {Math.ceil(asset.file.size / 1000)} KB</p>
            <a className="link" href={asset.url} download="sticker.webp">
              <Download /> Download sticker
            </a>
            {navigator.canShare?.({ files: [asset.file] }) && (
              <button className="link" onClick={() => share(asset.file)}>
                <Share2 />
                Share sticker
              </button>
            )}
          </>
        ) : (
          !error && <p role="status">Preparing sticker...</p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  );
}
