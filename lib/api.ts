import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { id, store } from "./db/store";

export const key = z.string().regex(/^[\w-]{24}$/);
export type Params = { params: Promise<{ id: string }> };
export async function session() {
  const jar = await cookies();
  const current = key.safeParse(jar.get("flower")?.value);
  if (current.success) return current.data;
  const token = id();
  jar.set("flower", token, { httpOnly: true, sameSite: "lax", maxAge: 86400 * 30, path: "/" });
  return token;
}
export class Problem extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export async function api(fn: () => Promise<unknown>) {
  try {
    const value = await fn();
    return value instanceof Response ? value : Response.json(value);
  } catch (e) {
    if (e instanceof Problem) return Response.json({ error: e.message }, { status: e.status });
    const invalid = e instanceof z.ZodError || e instanceof SyntaxError;
    return Response.json(
      { error: invalid ? "Invalid input" : "Could not complete this request." },
      { status: invalid ? 400 : 500 },
    );
  }
}
export async function draft(id: string) {
  const db = store();
  const entry = await db.get(key.parse(id));
  const owner = await session();
  if (!entry || entry.sender !== owner || entry.ready || !(await db.paid(id, owner)))
    throw new Problem("Paid draft required", 403);
  return entry;
}
