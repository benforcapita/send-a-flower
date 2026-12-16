import { CanvasTexture, SRGBColorSpace } from "three";

function canvas(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el.getContext("2d")!;
}

export async function cropPhoto(file: Blob) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const ctx = canvas(512, 512);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 512, 512);
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 512, 512);
  image.close();
  return new Promise<Blob>((resolve, reject) =>
    ctx.canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Could not crop photo"))),
      "image/jpeg",
      0.85,
    ),
  );
}

export async function photoTag(file: Blob, name: string) {
  await document.fonts.load("30px Caveat");
  const image = await createImageBitmap(file);
  const ctx = canvas(256, 300);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 256, 300);
  ctx.drawImage(image, 18, 18, 220, 220);
  image.close();
  ctx.font = "30px Caveat";
  ctx.textAlign = "center";
  ctx.fillStyle = "#453430";
  ctx.fillText(name, 128, 277, 220);
  const texture = new CanvasTexture(ctx.canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
