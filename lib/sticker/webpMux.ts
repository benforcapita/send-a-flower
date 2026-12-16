const ascii = (s: string) => new TextEncoder().encode(s);
function le(n: number, length = 4) {
  return Uint8Array.from({ length }, (_, i) => n >>> (8 * i));
}
function join(...parts: Uint8Array[]) {
  const result = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}
function chunk(name: string, data: Uint8Array) {
  return join(ascii(name), le(data.length), data, new Uint8Array(data.length % 2));
}
function image(frame: Uint8Array) {
  const view = new DataView(frame.buffer, frame.byteOffset, frame.length);
  const tag = (offset: number) => String.fromCharCode(...frame.subarray(offset, offset + 4));
  if (tag(0) !== "RIFF" || tag(8) !== "WEBP" || view.getUint32(4, true) + 8 !== frame.length)
    throw Error("Invalid WebP");
  const parts: Uint8Array[] = [];
  let found = false;
  for (let offset = 12; offset < frame.length;) {
    const name = tag(offset);
    const length = view.getUint32(offset + 4, true);
    const next = offset + 8 + length + (length % 2);
    if (next > frame.length) throw Error("Truncated WebP");
    if (name === "VP8 " || name === "VP8L" || name === "ALPH") {
      if (found) throw Error("Expected one still frame");
      parts.push(frame.subarray(offset, next));
      found = name !== "ALPH";
    }
    offset = next;
  }
  if (!found) throw Error("Missing image data");
  return join(...parts);
}
export function mux(frames: Uint8Array[], size = 512) {
  if (!frames.length) throw Error("No frames");
  const bounds = join(le(size - 1, 3), le(size - 1, 3));
  // Replace each full canvas rather than blending over the previous angle.
  const header = join(new Uint8Array(6), bounds, le(100, 3), le(2, 1));
  const data = join(
    ascii("WEBP"),
    chunk("VP8X", join(le(0x12), bounds)),
    chunk("ANIM", new Uint8Array(6)),
    ...frames.map((frame) => chunk("ANMF", join(header, image(frame)))),
  );
  return join(ascii("RIFF"), le(data.length), data);
}
