/**
 * The icons: one PNG per size the stores and the toolbar ask for, at exactly that size, named by
 * the manifest and copied into the build.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { buildChromeManifest, iconSizesInPixels } from "../src/manifest.ts";

const repositoryRoot = path.resolve(import.meta.dirname, "..");

/** Width and height from a PNG's header (the IHDR chunk), or undefined when it is not a PNG. */
function pngDimensionsOf(pngBytes: Buffer): { width: number; height: number } | undefined {
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!pngBytes.subarray(0, 8).equals(pngSignature)) {
    return undefined;
  }
  return { width: pngBytes.readUInt32BE(16), height: pngBytes.readUInt32BE(20) };
}

describe("the icons", () => {
  it("[GR-03] are the four sizes the stores and the toolbar ask for", () => {
    expect(iconSizesInPixels).toEqual([16, 32, 48, 128]);
  });

  it("[GR-03] are named by the manifest, for the extension and its toolbar button", () => {
    const manifest = buildChromeManifest("1.0.0");
    const expectedIcons = Object.fromEntries(
      iconSizesInPixels.map((size) => [String(size), `icons/icon-${size}.png`]),
    );
    expect(manifest.icons).toEqual(expectedIcons);
    expect(manifest.action.default_icon).toEqual(expectedIcons);
  });

  it.each(
    ["dist"].flatMap((builtDirectory) =>
      [16, 32, 48, 128].map((size) => [builtDirectory, size] as const),
    ),
  )("[GR-03] %s holds a %i px PNG", (builtDirectory, size) => {
    const iconBytes = readFileSync(
      path.join(repositoryRoot, builtDirectory, `icons/icon-${size}.png`),
    );
    expect(pngDimensionsOf(iconBytes)).toEqual({ width: size, height: size });
  });
});
