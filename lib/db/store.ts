import "server-only";
import { randomBytes } from "node:crypto";
import type { Gift } from "../card";
import { supabaseStore } from "./supabase";

export const id = () => randomBytes(18).toString("base64url");
export const kinds = ["sticker_webp", "static_webp", "og_png"] as const;
export type Assets = Record<(typeof kinds)[number], Blob>;
export type Order = {
  id: string;
  user_id: string;
  amount_minor: number;
  provider: string;
  provider_ref: string;
  status: "pending" | "paid" | "fulfilled";
};
export type Entry = Gift & { sender: string; ready: boolean; photo: boolean };
export interface Store {
  order(order: Order): Promise<void>;
  paid(id: string, owner: string): Promise<boolean>;
  save(id: string, entry: Entry, hash: string): Promise<boolean>;
  get(id: string): Promise<Entry | undefined>;
  sign(id: string): Promise<string>;
  upload(id: string, token: string, blob: Blob): Promise<boolean>;
  finish(id: string, assets: Assets): Promise<void>;
  read(id: string, kind: keyof Assets | "photo"): Promise<Blob | string | undefined>;
  log(id: string, channel: string): Promise<void>;
  remove(id: string): Promise<void>;
}

function memoryStore(): Store {
  const orders = new Map<string, Order>();
  const gifts = new Map<
    string,
    Entry & { hash: string; image?: Blob; assets?: Assets; events: { channel: string; time: number }[] }
  >();
  const tickets = new Map<string, { token: string; expires: number }>();
  return {
    async order(order) {
      orders.set(order.id, { ...order });
    },
    async paid(key, owner) {
      const o = orders.get(key);
      return o?.status === "paid" && o.user_id === owner;
    },
    async save(key, entry, hash) {
      if (gifts.has(key)) throw Error("Already saved");
      if ([...gifts.values()].some((item) => item.hash === hash)) return false;
      gifts.set(key, { ...entry, hash, events: [] });
      return true;
    },
    async get(key) {
      return gifts.get(key);
    },
    async sign(key) {
      const token = id();
      tickets.set(key, { token, expires: Date.now() + 600000 });
      return `/api/photos?id=${key}&token=${token}`;
    },
    async upload(key, token, blob) {
      const ticket = tickets.get(key),
        entry = gifts.get(key);
      if (!entry || entry.ready || !ticket || ticket.token !== token || ticket.expires < Date.now())
        return false;
      tickets.delete(key);
      entry.photo = true;
      entry.image = blob;
      return true;
    },
    async finish(key, assets) {
      const order = orders.get(key)!;
      if (order.status !== "paid") throw Error("Not paid");
      Object.assign(gifts.get(key)!, { assets, ready: true });
      order.status = "fulfilled";
    },
    async read(key, kind) {
      const entry = gifts.get(key);
      return kind === "photo" ? entry?.image : entry?.assets?.[kind];
    },
    async log(key, channel) {
      gifts.get(key)?.events.push({ channel, time: Date.now() });
    },
    async remove(key) {
      gifts.delete(key);
      tickets.delete(key);
    },
  };
}
const globalStore = globalThis as typeof globalThis & { flowerStore?: Store };
export function store() {
  if (process.env.SUPABASE_URL && process.env.LOCAL_MOCK !== "1") return supabaseStore();
  return (globalStore.flowerStore ??= memoryStore());
}
