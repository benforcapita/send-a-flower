import sharp from "sharp";
import { z } from "zod";
import { api, draft, key, Problem, type Params } from "@/lib/api";
import { store, kinds, type Assets } from "@/lib/db/store";

export function POST(req: Request, { params }: Params) {
  return api(async () => {
    const { id } = await params;
    await draft(id);
    const data = await req.formData();
    const assets = {} as Assets;
    for (const kind of kinds) {
      const file = data.get(kind);
      const png = kind === "og_png",
        animated = kind === "sticker_webp";
      if (
        !(file instanceof File) ||
        file.size > (png ? 4000000 : animated ? 500000 : 100000) ||
        file.type !== (png ? "image/png" : "image/webp")
      )
        throw new Problem(`Invalid ${kind}`);
      const info = await sharp(await file.arrayBuffer(), { animated: true }).metadata();
      if (
        info.format !== (png ? "png" : "webp") ||
        info.width !== (png ? 1200 : 512) ||
        (info.pageHeight ?? info.height) !== (png ? 630 : 512) ||
        (animated ? ![16, 24].includes(info.pages ?? 0) : Number(info.pages ?? 1) !== 1)
      )
        throw new Problem("Invalid image dimensions");
      assets[kind] = file;
    }
    await store().finish(id, assets);
    return { ok: true };
  });
}

export function GET(req: Request, { params }: Params) {
  return api(async () => {
    const id = key.parse((await params).id);
    const kind = z.enum([...kinds, "photo"]).parse(new URL(req.url).searchParams.get("kind"));
    const db = store(),
      gift = await db.get(id);
    if (!gift?.ready || (kind === "photo" && !gift.photo)) throw new Problem("Not found", 404);
    const data = await db.read(id, kind);
    if (!data) throw new Problem("Not found", 404);
    if (typeof data === "string") return Response.redirect(data);
    return new Response(data, {
      headers: { "Content-Type": data.type, "Cache-Control": "private, no-store" },
    });
  });
}
