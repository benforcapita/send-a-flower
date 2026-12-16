import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test("demo previews the sticker but does not export a file until Share", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const asset of ["index.html", "demo.css", "demo.js"]) {
    await page.route(`**/${asset}`, (route) => route.fulfill({ path: resolve("send-a-flower", asset) }));
  }
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true });
    const encode = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      document.body.dataset.encoded = "yes";
      return encode.apply(this, args);
    };
  });
  await page.goto("/index.html");
  await page.getByRole("button", { name: "Sticker", exact: true }).click();
  const preview = page.getByLabel("Sticker preview");
  const download = page.getByRole("link", { name: "Download sticker" });
  const share = page.getByRole("button", { name: "Share sticker", exact: true });
  for (const next of ["Create bouquet", "Test checkout"]) {
    await expect(preview).toBeVisible();
    await expect(download).toHaveCount(0);
    await expect(share).toHaveCount(0);
    await expect(page.locator("body")).not.toHaveAttribute("data-encoded", "yes");
    await page.getByRole("button", { name: next }).click();
  }
  await expect(page.getByText("$0.99 USD", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit card" }).click();
  await page.getByLabel("Message").fill("A second look");
  await page.getByRole("button", { name: /Test checkout/ }).click();
  await expect(page.getByText("A second look")).toBeVisible();
  await page.getByRole("button", { name: "Google Pay" }).click();
  await page.getByLabel("Simulate a decline").check();
  await page.getByRole("button", { name: /Simulate payment/ }).click();
  await expect(page.getByRole("alert")).toContainText("declined");
  await expect(page.getByLabel("Bouquet link")).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveAttribute("data-encoded", "yes");
  await expect(download).toHaveCount(0);
  await expect(share).toHaveCount(0);
  await page.getByRole("button", { name: /Retry test payment/ }).click();
  await expect(page.getByText(/Google Pay test successful/)).toBeVisible();
  await expect(download).toBeVisible({ timeout: 60000 });
  await expect(share).toBeVisible();
  await expect(download).toHaveAttribute("download", "sticker.webp");
  const url = await page.getByLabel("Bouquet link").inputValue();
  expect(url.length).toBeLessThan(80);
  for (const name of ["WhatsApp", "SMS"]) {
    const href = await page.getByRole("link", { name }).getAttribute("href");
    expect(decodeURIComponent(href!)).toContain(url);
  }
  await page.route(new URL(url).origin + "/", (route) =>
    route.fulfill({ path: resolve("send-a-flower", "index.html") }),
  );
  await page.goto(url);
  await expect(page.getByText("A second look")).toBeVisible();
  await expect(page.getByRole("button", { name: "Flip card" })).toBeVisible();
});
