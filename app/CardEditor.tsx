"use client";
import { ImagePlus } from "lucide-react";
import type { Card } from "@/lib/card";

export default function CardEditor({
  card,
  change,
  photo,
  select,
  consent,
  agree,
}: {
  card: Card;
  change: (c: Card) => void;
  photo?: Blob;
  select: (file?: File) => void;
  consent: boolean;
  agree: (v: boolean) => void;
}) {
  return (
    <>
      <div className="pair">
        {(["to", "from"] as const).map((key) => (
          <label key={key}>
            {key === "to" ? "To" : "From"}
            <input
              dir="auto"
              maxLength={60}
              value={card[key]}
              onChange={(e) => change({ ...card, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <label>
        Message <small>{card.message.length}/280</small>
        <textarea
          dir="auto"
          maxLength={280}
          rows={3}
          className={card.theme}
          value={card.message}
          onChange={(e) => change({ ...card, message: e.target.value })}
        />
      </label>
      <div className="fonts">
        {(["hand", "serif", "sans"] as const).map((theme, i) => (
          <button
            key={theme}
            className={theme}
            aria-pressed={card.theme === theme}
            onClick={() => change({ ...card, theme })}
          >
            {["Handwritten", "Classic", "Modern"][i]}
          </button>
        ))}
      </div>
      {process.env.NEXT_PUBLIC_FLOWER_DEMO === "1" ? null : photo ? (
        <>
          <button className="link" onClick={() => select()}>
            Remove photo
          </button>
          <label className="consent">
            <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} />I have
            the right to share this photo and include it in the link preview.
          </label>
        </>
      ) : (
        <label className="upload">
          <ImagePlus /> Add a photo tag <span>Optional</span>
          <input type="file" accept="image/*" onChange={(e) => select(e.target.files?.[0])} />
        </label>
      )}
    </>
  );
}
