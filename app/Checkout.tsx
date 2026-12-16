"use client";
import { useState } from "react";
import { ArrowLeft, Check, CreditCard, Flower2, Wallet } from "lucide-react";
import type { Gift } from "@/lib/card";
import { bouquetPriceLabel } from "@/lib/payments/pricing";

const methods = ["Apple Pay", "Google Pay", "Card"] as const;
export type TestMethod = (typeof methods)[number];

export default function Checkout({
  recipe,
  card,
  photo,
  edit,
  confirm,
}: Gift & { photo: boolean; edit: () => void; confirm: (method: TestMethod) => void }) {
  const [method, choose] = useState<TestMethod>("Apple Pay");
  const [decline, setDecline] = useState(false);
  const [declined, setDeclined] = useState(false);
  function submit() {
    if (decline) {
      setDecline(false);
      setDeclined(true);
      return;
    }
    setDeclined(false);
    confirm(method);
  }
  return (
    <>
      <div className="checkout-heading">
        <button onClick={edit}>
          <ArrowLeft /> Edit card
        </button>
        <span>Test mode</span>
      </div>
      <h1 tabIndex={-1}>
        One last <em>step.</em>
      </h1>
      <section className="receipt" aria-label="Order summary">
        <div className="receipt-row">
          <Flower2 />
          <div>
            <h2>{recipe.title}</h2>
            <p>
              One 3D bouquet
              {card.to && (
                <>
                  {" "}
                  for <bdi>{card.to}</bdi>
                </>
              )}
            </p>
          </div>
        </div>
        {card.message && (
          <blockquote className={card.theme} dir="auto">
            {card.message}
          </blockquote>
        )}
        <p>Includes your card{photo ? ", photo tag" : ""}, animated sticker and gift link.</p>
        <div className="receipt-total">
          <span>One-time total</span>
          <strong>{bouquetPriceLabel}</strong>
        </div>
      </section>
      <div>
        <h2 id="method-label">Simulated payment method</h2>
        <div className="payment-options" role="group" aria-labelledby="method-label">
          {methods.map((option) => (
            <button key={option} aria-pressed={method === option} onClick={() => choose(option)}>
              {option === "Card" ? <CreditCard /> : <Wallet />}
              {option}
            </button>
          ))}
        </div>
      </div>
      <p className="test-disclosure">
        This is a test. No wallet will open, no card details are needed and you won't be charged.
      </p>
      <label className="simulate-decline">
        <input type="checkbox" checked={decline} onChange={(e) => setDecline(e.target.checked)} />
        Simulate a decline on the next attempt
      </label>
      {declined && (
        <p role="alert">
          Test payment declined. Your bouquet is saved on this screen. Try again or edit your card.
        </p>
      )}
      <button className="primary" onClick={submit}>
        <Check /> {declined ? "Retry test payment" : "Simulate payment"} · {bouquetPriceLabel}
      </button>
    </>
  );
}
