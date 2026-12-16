import "server-only";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import type { Store } from "./store";

function checked<T>({ data, error }: { data: T; error: unknown }) {
  if (error) throw error;
  return data;
}
export function supabaseStore(): Store {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const bucket = db.storage.from("bouquets");
  return {
    async order(order) {
      checked(await db.from("orders").upsert(order));
    },
    async paid(id, user_id) {
      return !!checked(
        await db.from("orders").select("id").match({ id, user_id, status: "paid" }).maybeSingle(),
      );
    },
    async save(id, entry, hash) {
      return checked(
        await db.rpc("save_gift", {
          bid: id,
          owner_id: entry.sender,
          design: entry.recipe,
          digest: hash,
          note: entry.card,
        }),
      );
    },
    async get(id) {
      const row = checked(
        await db
          .from("bouquets")
          .select("recipe,sender_id,status,cards(*),photos(slot)")
          .eq("id", id)
          .maybeSingle(),
      );
      if (!row) return;
      const c = Array.isArray(row.cards) ? row.cards[0] : row.cards;
      return {
        recipe: row.recipe,
        sender: row.sender_id,
        ready: row.status !== "draft",
        photo: row.photos.length > 0,
        card: { to: c.to_name, from: c.from_name, message: c.message, theme: c.theme },
      };
    },
    async sign(id) {
      const ticket = checked(await bucket.createSignedUploadUrl(`${id}/incoming.jpg`));
      checked(
        await db
          .from("photos")
          .upsert(
            { bouquet_id: id, slot: "tag", storage_path: `${id}/photo` },
            { onConflict: "bouquet_id,slot" },
          ),
      );
      return ticket!.signedUrl;
    },
    async upload() {
      return false;
    },
    async finish(id, assets) {
      if ((await this.get(id))?.photo) {
        const raw = checked(await bucket.download(`${id}/incoming.jpg`))!;
        const clean = await sharp(await raw.arrayBuffer(), { limitInputPixels: 512 * 512 })
          .resize(512, 512)
          .jpeg({ quality: 85 })
          .toBuffer();
        checked(await bucket.upload(`${id}/photo`, clean, { contentType: "image/jpeg", upsert: true }));
      }
      const files = await Promise.all(
        Object.entries(assets).map(async ([kind, file]) => {
          const storage_path = `${id}/${kind}`;
          checked(await bucket.upload(storage_path, file, { contentType: file.type, upsert: true }));
          return { kind, storage_path, bytes: file.size };
        }),
      );
      checked(await db.rpc("finish_gift", { bid: id, files }));
      checked(await bucket.remove([`${id}/incoming.jpg`]));
    },
    async read(id, kind) {
      return checked(await bucket.createSignedUrl(`${id}/${kind}`, 7 * 86400))!.signedUrl;
    },
    async log(id, channel) {
      checked(await db.from("share_events").insert({ bouquet_id: id, channel }));
      checked(await db.from("bouquets").update({ status: "shared" }).eq("id", id));
    },
    async remove(id) {
      const files = checked(await bucket.list(id)) ?? [];
      if (files.length) checked(await bucket.remove(files.map((f) => `${id}/${f.name}`)));
      checked(await db.from("bouquets").delete().eq("id", id));
    },
  };
}
