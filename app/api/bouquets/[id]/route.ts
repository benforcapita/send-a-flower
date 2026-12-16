import { z } from "zod";
import { api, key, Problem, session, type Params } from "@/lib/api";
import { store } from "@/lib/db/store";

export function POST(req: Request, { params }: Params) {
  return api(async () => {
    const id = key.parse((await params).id);
    const { channel } = z
      .strictObject({ channel: z.enum(["native", "whatsapp", "sms", "copy"]) })
      .parse(await req.json());
    if (!(await store().get(id))?.ready) throw new Problem("Not found", 404);
    await store().log(id, channel);
    return { ok: true };
  });
}
export function DELETE(_: Request, { params }: Params) {
  return api(async () => {
    const id = key.parse((await params).id);
    if ((await store().get(id))?.sender !== (await session())) throw new Problem("Not authorized", 403);
    await store().remove(id);
    return { ok: true };
  });
}
