"use client";
import { useState, useEffect } from "react";
import { Download } from "lucide-react";
import type { BouquetRecipe } from "@/lib/recipe/schema";

export default function Sticker({
  recipe,
  onReady,
}: {
  recipe: BouquetRecipe;
  onReady?: (file: File) => void;
}) {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("Preparing sticker...");
  useEffect(() => {
    let active = true,
      objectUrl = "";
    import("@/lib/sticker/render")
      .then(({ renderAssets }) => renderAssets(recipe))
      .then(({ sticker_webp }) => {
        if (!active) return;
        const file = new File([sticker_webp], "sticker.webp", { type: "image/webp" });
        objectUrl = URL.createObjectURL(file);
        setUrl(objectUrl);
        onReady?.(file);
      })
      .catch(() => {
        if (active)
          setMessage(
            "Sticker export unavailable here. You can still share the link or try desktop Chrome.",
          );
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [recipe, onReady]);
  return url ? (
    <a className="link" href={url} download="sticker.webp">
      <Download />
      Download sticker
    </a>
  ) : (
    <p role="status">{message}</p>
  );
}
