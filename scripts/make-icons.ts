/**
 * Renders the icon's SVG source into the PNGs the manifests name: `src/icons/icon-<size>.png`.
 * 16 px uses `icon-small.svg`, a simpler drawing without the check badge, which is noise at that
 * size; the others use `icon.svg`. The PNGs are committed, so a build never needs a browser. Run
 * after changing an SVG: `npm run icons` (needs Playwright's Chromium).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { chromium } from "@playwright/test";

import { iconSizesInPixels } from "../src/manifest.ts";

const iconsDirectory = path.resolve(import.meta.dirname, "../src/icons");

/** The SVG drawing for a size: the simple one below 32 px. */
function svgFileForSize(sizeInPixels: number): string {
  return sizeInPixels < 32 ? "icon-small.svg" : "icon.svg";
}

const browser = await chromium.launch();
try {
  for (const sizeInPixels of iconSizesInPixels) {
    const svgText = await readFile(path.join(iconsDirectory, svgFileForSize(sizeInPixels)), "utf8");
    const page = await browser.newPage({
      viewport: { width: sizeInPixels, height: sizeInPixels },
      deviceScaleFactor: 1,
    });
    const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(svgText).toString("base64")}`;
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}</style><img src="${svgDataUrl}" width="${sizeInPixels}" height="${sizeInPixels}">`,
    );
    await page.screenshot({
      path: path.join(iconsDirectory, `icon-${sizeInPixels}.png`),
      omitBackground: true,
    });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(`icons: ${iconSizesInPixels.join(", ")} px written to src/icons/`);
