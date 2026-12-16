import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { stat } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

test("mock checkout, consent, SSR, viewer, sticker and still", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator("canvas").waitFor();
  await page.getByPlaceholder("Their name").fill("Ben");
  await page.getByRole("button", { name: "Create bouquet" }).click();
  await page.getByLabel("Message").fill("Hello <b>Ben</b>!");
  const jpeg = await sharp({ create: { width: 680, height: 400, channels: 3, background: "#578ad5" } })
    .jpeg()
    .toBuffer();
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "blue.jpg", mimeType: "image/jpeg", buffer: jpeg });
  const consent = page.getByRole("checkbox");
  await consent.waitFor();
  const checkout = page.getByRole("button", { name: /Test checkout/ });
  await expect(checkout).toBeDisabled();
  await consent.check();
  await checkout.click();
  await expect(page.getByText("Hello <b>Ben</b>!")).toBeVisible();
  await expect(page.getByLabel("Bouquet link")).toHaveCount(0);
  await page.getByRole("button", { name: /Simulate payment/ }).click();
  const link = page.getByRole("link", { name: "Open viewer" });
  const error = page.locator("main [role=alert]");
  await expect(link.or(error)).toBeVisible({ timeout: 90000 });
  expect(await error.allTextContents()).toEqual([]);
  await link.click();
  await page.getByRole("button", { name: "Open bouquet" }).click();
  await expect(page.getByText("Hello <b>Ben</b>!")).toBeVisible();
  await page.locator("canvas").waitFor();
  await page.getByRole("button", { name: "Pause" }).click();
  const html = await (await page.request.get(page.url())).text();
  expect(html).toContain('property="og:image"');
  const id = page.url().split("/").pop();
  const assets = `/api/bouquets/${id}/assets?kind=`;
  for (const [kind, width, height] of [
    ["photo", 512, 512],
    ["static_webp", 512, 512],
    ["og_png", 1200, 630],
  ] as const) {
    const bytes = await (await page.request.get(assets + kind)).body();
    expect(await sharp(bytes).metadata()).toMatchObject({ width, height });
    if (kind === "static_webp") expect(bytes.length).toBeLessThanOrEqual(100000);
  }
  await page.screenshot({ path: info.outputPath("viewer.png"), fullPage: true });
  const save = page.waitForEvent("download");
  await page.getByText("Download sticker").click();
  const download = await save;
  const path = await download.path();
  const size = (await stat(path)).size;
  expect(size).toBeLessThanOrEqual(500000);
  const meta = await sharp(path, { animated: true }).metadata();
  expect([16, 24]).toContain(meta.pages);
  expect(meta).toMatchObject({ width: 512, pageHeight: 512, hasAlpha: true, loop: 0 });
  expect(meta.delay?.every((t) => t === 100)).toBe(true);
  console.log(`${meta.pages} frames, ${size} bytes`);
  expect(errors).toEqual([]);
});

test("mobile layout, local preview and unpaid access", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("canvas").waitFor();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole("button", { name: "Calm" }).click();
  await page.getByRole("button", { name: "Create bouquet" }).click();
  const href = await page.getByText("Local preview without photo").getAttribute("href");
  await page.goto(href!);
  await expect(page.getByText("A quiet moment, just for you.")).toBeVisible();
  const local = pathToFileURL(resolve("offline/index.html"));
  local.hash = new URL(page.url()).hash;
  await page.goto(local.href);
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByText("A quiet moment, just for you.")).toBeVisible();
  const res = await page.request.post("/api/bouquets", { data: { id: "A".repeat(24) } });
  expect(res.status()).toBe(402);
});
