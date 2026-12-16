"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  Cloud,
  Heart,
  MoonStar,
  RefreshCw,
  Smile,
  Sparkles,
  Sun,
  Flower2,
  X,
  Check,
} from "lucide-react";
import type { Texture } from "three";
import { moods, type BouquetRecipe } from "@/lib/recipe/schema";
import { preview } from "@/lib/recipe/preview";
import { demoFragment, fragment, type Card } from "@/lib/card";
import { mockRecipe } from "@/lib/recipe/mock";
import CardEditor from "./CardEditor";
import Stage from "./Stage";
import Share from "./Share";

const icons = [Sun, Cloud, Heart, Smile, MoonStar, Flower2];
const steps = ["Bouquet", "Card", "Share"];
const sample = preview("joyful");
const demo = process.env.NEXT_PUBLIC_FLOWER_DEMO === "1";
async function post(path: string, body: unknown) {
  const res = await fetch("/api/" + path, {
    method: "POST",
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error);
  return result;
}
export default function Create() {
  const [step, setStep] = useState(0);
  const [recipe, setRecipe] = useState<BouquetRecipe>(sample);
  const [hints, hint] = useState("");
  const [card, change] = useState<Card>({ to: "", from: "", message: "", theme: "hand" });
  const [photo, setPhoto] = useState<Blob>();
  const [tag, setTag] = useState<Texture>();
  const [consent, agree] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, fail] = useState("");
  const [gift, setGift] = useState<{ id?: string; sticker?: Blob; hash?: string }>();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    setTag(undefined);
    if (!photo) return;
    let active = true,
      t: Texture | undefined;
    import("@/lib/flower/photoTag")
      .then((m) => m.photoTag(photo, card.to))
      .then((texture) => {
        if (active) {
          t = texture;
          setTag(t);
        } else texture.dispose();
      })
      .catch(() => fail("Unable to display photo. Remove it and try again."));
    return () => {
      active = false;
      t?.dispose();
    };
  }, [photo, card.to]);
  async function run(label: string, task: () => Promise<void>) {
    fail("");
    setBusy(label);
    try {
      await task();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy("");
    }
  }
  function grow() {
    return run("Growing your bouquet...", async () => {
      const next: BouquetRecipe = demo
        ? mockRecipe(crypto.getRandomValues(new Uint32Array(1))[0], { mood: recipe.mood, text: hints })
        : (await post("recipes", { mood: recipe.mood, hints })).recipe;
      setRecipe(next);
      if (!card.message || card.message === recipe.cardSuggestion)
        change({ ...card, message: next.cardSuggestion });
      setStep(1);
    });
  }
  function select(file?: File) {
    agree(false);
    setPhoto(undefined);
    if (file)
      void run("Cropping photo...", async () => {
        const { cropPhoto } = await import("@/lib/flower/photoTag");
        setPhoto(await cropPhoto(file));
      });
  }
  function checkout() {
    if (demo) {
      setGift({ hash: demoFragment({ recipe, card }) });
      setStep(2);
      return;
    }
    return run("Making your sticker...", async () => {
      const { renderAssets, needsServer, serverFallback } = await import("@/lib/sticker/render");
      if (needsServer()) return serverFallback();
      const { id } = await post("checkout", {});
      const saved = await post("bouquets", { id, recipe, card });
      setRecipe(saved.recipe);
      if (photo) {
        const { url } = await post("photos", { id, consent });
        const put = await fetch(url, {
          method: "PUT",
          body: photo,
          headers: { "Content-Type": "image/jpeg" },
        });
        if (!put.ok) throw Error("Photo upload failed");
      }
      const assets = await renderAssets(saved.recipe, tag);
      const data = new FormData();
      for (const [kind, file] of Object.entries(assets)) data.append(kind, file, kind);
      await post(`bouquets/${id}/assets`, data);
      setGift({ id, sticker: assets.sticker_webp });
      setStep(2);
    });
  }
  return (
    <>
      <header>
        <a href="/" className="brand">
          <svg viewBox="0 0 40 40" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <ellipse key={i} cx="20" cy="10" rx="5.6" ry="9.2" transform={`rotate(${i * 45} 20 20)`} />
            ))}
            <circle cx="20" cy="20" r="6.3" fill="#ffce49" />
          </svg>
          Send a Flower
        </a>
        <ol>
          {steps.map((s, i) => (
            <li
              key={s}
              className={i <= step ? "active" : ""}
              aria-current={i === step ? "step" : undefined}
            >
              <b>{i < step ? <Check size={15} /> : i + 1}</b>
              {s}
            </li>
          ))}
        </ol>
        <button className="help" onClick={() => dialog.current?.showModal()}>
          <CircleHelp /> How it works
        </button>
      </header>
      <main className="create">
        <Stage recipe={recipe} photo={step ? tag : undefined} />
        <fieldset disabled={!!busy}>
          {step === 0 ? (
            <>
              <div className="intro">
                <h1>
                  Make their <em>day.</em>
                </h1>
                <p>Create a one-of-a-kind 3D bouquet, add a note, and send it with a link.</p>
              </div>
              <label>
                Who is it for?
                <input
                  dir="auto"
                  maxLength={60}
                  placeholder="Their name"
                  value={card.to}
                  onChange={(e) => change({ ...card, to: e.target.value })}
                />
              </label>
              <div>
                <h2>Pick a mood</h2>
                <div className="moods">
                  {moods.map((m, i) => {
                    const Icon = icons[i];
                    return (
                      <button
                        key={m}
                        aria-pressed={recipe.mood === m}
                        onClick={() => setRecipe(preview(m))}
                      >
                        <Icon />
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label>
                Any special touches? <span>Optional</span>
                <textarea
                  dir="auto"
                  placeholder="She loves pink, daisies, and sunny afternoons..."
                  rows={2}
                  maxLength={180}
                  value={hints}
                  onChange={(e) => hint(e.target.value)}
                />
              </label>
              <button className="primary" onClick={grow}>
                <Sparkles /> Create bouquet <ArrowRight />
              </button>
            </>
          ) : step === 1 ? (
            <>
              <div className="pair actions">
                <button
                  onClick={() => {
                    setStep(0);
                    fail("");
                  }}
                >
                  <ArrowLeft /> Bouquet
                </button>
                <button onClick={grow}>
                  <RefreshCw /> Another one
                </button>
              </div>
              <h1>
                Add a <em>note.</em>
              </h1>
              <CardEditor {...{ card, change, photo, select, consent, agree }} />
              <button disabled={!!photo && (!consent || !tag)} className="primary" onClick={checkout}>
                {demo ? "Create share link" : "Mock checkout & create link"} <ArrowRight />
              </button>
              {demo ? (
                <p>Anyone with the link can read your note. Photos are not included in demo links.</p>
              ) : (
                <a
                  className="link"
                  target="_blank"
                  rel="noreferrer"
                  href={"/view" + fragment({ recipe, card })}
                >
                  Local preview without photo
                </a>
              )}
            </>
          ) : (
            gift && (
              <>
                <h1>
                  Ready to <em>share.</em>
                </h1>
                <Share {...gift} recipe={recipe} />
              </>
            )
          )}
          {busy && (
            <div className="busy" role="status">
              <RefreshCw />
              {busy}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </fieldset>
      </main>
      <dialog ref={dialog}>
        <button className="circle" aria-label="Close" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        <h1>
          How it <em>works.</em>
        </h1>
        <p>1. Pick a mood and describe a bouquet. Drag the flowers to see every angle.</p>
        {demo ? (
          <>
            <p>2. Add a note. Your bouquet and card are encoded in the link, not saved on a server.</p>
            <p>3. Share the link or download the sticker. Anyone with the link can read the note.</p>
          </>
        ) : (
          <>
            <p>2. Add a personal note or a photo tag. Mock checkout costs nothing.</p>
            <p>
              3. Preview the link and download a rotating WebP. Anyone with the link can see the card and
              photo. Local links only work while this server is running.
            </p>
          </>
        )}
      </dialog>
    </>
  );
}
