"use client";
import { useEffect, useState } from "react";
import { readFragment, type Gift } from "@/lib/card";
import Stage from "../Stage";
import Note from "../Note";
import Sticker from "../Sticker";

export default function View() {
  const [gift, setGift] = useState<Gift | null>();
  useEffect(() => {
    const read = () => {
      try {
        setGift(readFragment(location.hash));
      } catch {
        setGift(null);
      }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  if (!gift) return <p>{gift === null ? "This flower link is invalid." : "Opening..."}</p>;
  return (
    <main className="viewer">
      <Stage recipe={gift.recipe} preview={false} />
      <Note card={gift.card} />
      {process.env.NEXT_PUBLIC_FLOWER_DEMO === "1" && (
        <>
          <Sticker key={gift.recipe.seed} recipe={gift.recipe} />
          <a className="primary" href="/">
            Send a flower back
          </a>
        </>
      )}
    </main>
  );
}
