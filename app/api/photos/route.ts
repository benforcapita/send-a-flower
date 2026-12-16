import sharp from "sharp";
import { api, draft, key, Problem } from "@/lib/api";
import { store } from "@/lib/db/store";

export function POST(req: Request) {
  return api(async () => {
    const body = await req.json();
    if (body?.consent !== true) throw new Problem("Consent required");
    await draft(body.id);
    return { url: await store().sign(body.id) };
  });
}
export function PUT(req: Request) {
  return api(async () => {
    const params = new URL(req.url).searchParams;
    const id = key.parse(params.get("id"));
    await draft(id);
    const input = await req.arrayBuffer();
    const clean = await sharp(input, { limitInputPixels: 512 * 512 })
      .resize(512, 512)
      .jpeg({ quality: 85 })
      .toBuffer();
    if (
      !(await store().upload(
        id,
        key.parse(params.get("token")),
        new Blob([new Uint8Array(clean)], { type: "image/jpeg" }),
      ))
    )
      throw new Problem("Upload expired", 403);
    return { ok: true };
  });
}
