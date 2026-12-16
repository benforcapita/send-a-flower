import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { store } from "@/lib/db/store";
import { key, type Params } from "@/lib/api";
import Recipient from "./Recipient";

export const dynamic = "force-dynamic";
const load = cache(async (id: string) => {
  if (!key.safeParse(id).success) notFound();
  const item = await store().get(id);
  if (!item?.ready) notFound();
  return item;
});
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const {
    recipe: { title },
  } = await load(id);
  const h = await headers();
  const origin = process.env.APP_ORIGIN || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return {
    title,
    robots: { index: false },
    openGraph: {
      title,
      images: [
        {
          url: `${origin}/api/bouquets/${id}/assets?kind=og_png`,
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}
export default async function Page({ params }: Params) {
  const { id } = await params;
  const { recipe, card, photo } = await load(id);
  return <Recipient gift={{ recipe, card }} id={id} photo={photo} />;
}
