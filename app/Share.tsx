"use client";
import { useState, useEffect } from "react";
import type { BouquetRecipe } from "@/lib/recipe/schema";
import Sticker from "./Sticker";
import { Share2, Link2, MessageCircle, MessageSquare, ArrowUpRight } from "lucide-react";

export default function Share({
  id,
  sticker,
  hash,
  recipe,
}: {
  id?: string;
  sticker?: Blob;
  hash?: string;
  recipe: BouquetRecipe;
}) {
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File>();
  const url = location.origin + (hash ? "/" + hash : "/b/" + id);
  useEffect(() => {
    if (sticker) setFile(new File([sticker], "sticker.webp", { type: "image/webp" }));
  }, [sticker]);
  const files = file ? [file] : [];
  const attach = !!file && !!navigator.canShare?.({ files, url });
  const text = encodeURIComponent(`Flowers for you! ${url}`);
  function log(channel: string) {
    if (!id) return;
    void fetch(`/api/bouquets/${id}`, {
      method: "POST",
      body: JSON.stringify({ channel }),
      keepalive: true,
    });
  }
  async function share(native: boolean) {
    try {
      if (native) {
        await navigator.share(attach ? { files, url } : { url });
      } else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied");
      }
      log(native ? "native" : "copy");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMessage("Could not share. Copy the link manually.");
    }
  }
  return (
    <>
      <p>Open the bouquet to preview the card. WhatsApp and SMS share the link only.</p>
      <a className="primary" href={url}>
        Open viewer <ArrowUpRight />
      </a>
      <div className="pair">
        <a onClick={() => log("whatsapp")} href={`https://wa.me/?text=${text}`}>
          <MessageCircle />
          WhatsApp
        </a>
        <a onClick={() => log("sms")} href={`sms:?&body=${text}`}>
          <MessageSquare />
          SMS
        </a>
      </div>
      <div className="pair">
        <button onClick={() => share(false)}>
          <Link2 />
          Copy link
        </button>
        {typeof navigator.share === "function" && (
          <button onClick={() => share(true)}>
            <Share2 />
            {attach ? "Share with sticker" : "Share link"}
          </button>
        )}
      </div>
      {hash && <Sticker recipe={recipe} onReady={setFile} />}
      <input readOnly value={url} aria-label="Bouquet link" onFocus={(e) => e.target.select()} />
      <span role="status">{message}</span>
      <a className="link" href="/">
        Make another bouquet
      </a>
    </>
  );
}
