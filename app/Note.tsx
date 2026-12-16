"use client";
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import type { Card } from "@/lib/card";

export default function Note({ card }: { card: Card }) {
  const [back, flip] = useState(false);
  return (
    <button className={`note ${card.theme}`} onClick={() => flip(!back)} aria-label="Flip card">
      {back ? (
        <>With love, {card.from || "a friend"}</>
      ) : (
        <>
          {card.to && <strong dir="auto">To {card.to}</strong>}
          <span dir="auto">{card.message}</span>
          {card.from && <em dir="auto">From {card.from}</em>}
        </>
      )}
      <RefreshCw />
    </button>
  );
}
