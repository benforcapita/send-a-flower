"use client";
import { useState, useEffect } from "react";
import { Download, MailOpen, ImageDown } from "lucide-react";
import type { Texture } from "three";
import type { Gift } from "@/lib/card";
import Stage from "../../Stage";
import Note from "../../Note";

export default function Recipient({ gift, id, photo }: { gift: Gift; id: string; photo: boolean }) {
  const [open, setOpen] = useState(false);
  const [texture, setTexture] = useState<Texture>();
  const [error, setError] = useState("");
  const url = `/api/bouquets/${id}/assets?kind=`;
  useEffect(() => {
    if (!open || !photo) return;
    let active = true,
      tag: Texture | undefined;
    Promise.all([import("@/lib/flower/photoTag"), fetch(url + "photo").then((r) => r.blob())])
      .then(([{ photoTag }, file]) => photoTag(file, gift.card.to))
      .then((t) => {
        if (active) {
          tag = t;
          setTexture(t);
        } else t.dispose();
      })
      .catch(() => setError("Photo unavailable"));
    return () => {
      active = false;
      tag?.dispose();
    };
  }, [open, photo, url, gift.card.to]);
  async function download(kind: string, name: string) {
    try {
      const res = await fetch(url + kind);
      if (!res.ok) throw Error();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      setError("Download unavailable");
    }
  }
  if (!open)
    return (
      <main className="envelope">
        <img src={url + "og_png"} alt={gift.recipe.title} />
        <h1>
          Flowers for <em>{gift.card.to || "you"}</em>
        </h1>
        <button className="primary" onClick={() => setOpen(true)}>
          <MailOpen /> Open bouquet
        </button>
      </main>
    );
  return (
    <main className="viewer">
      <Stage recipe={gift.recipe} photo={texture} preview={false} poster={url + "og_png"} />
      <Note card={gift.card} />
      {error && <p role="alert">{error}</p>}
      <div className="pair">
        <button onClick={() => download("sticker_webp", "sticker.webp")}>
          <Download /> Download sticker
        </button>
        <button onClick={() => download("static_webp", "bouquet.webp")}>
          <ImageDown /> Save image
        </button>
      </div>
      <a className="primary" href="/">
        Send a flower back
      </a>
    </main>
  );
}
