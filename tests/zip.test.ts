/**
 * The store package's zip writer, read back by Python's zip reader, which checks every entry's
 * checksum and size: a writer tested with its own reader could be wrong twice the same way.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { zipOf } from "../scripts/zip.ts";

/** Prints each entry's name and its bytes in hexadecimal, as one JSON object. */
const readZipInPython = `
import json, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as archive:
    assert archive.testzip() is None
    print(json.dumps({name: archive.read(name).hex() for name in archive.namelist()}))
`;

describe("[GR-03] the store package's zip", () => {
  const entries = [
    { name: "manifest.json", contents: Buffer.from('{"name":"Plainlink"}') },
    { name: "icons/icon-16.png", contents: randomBytes(5_000) },
    { name: "_locales/de/größe.json", contents: Buffer.from("ü".repeat(10_000)) },
    { name: "empty.txt", contents: Buffer.alloc(0) },
  ];

  it("holds every file, byte for byte, for another program to read", () => {
    const scratchDirectory = mkdtempSync(path.join(tmpdir(), "plainlink-zip-"));
    try {
      const zipFile = path.join(scratchDirectory, "package.zip");
      writeFileSync(zipFile, zipOf(entries));
      const printedEntries = execFileSync("python3", ["-I", "-c", readZipInPython, zipFile], {
        encoding: "utf8",
      });
      expect(JSON.parse(printedEntries)).toEqual(
        Object.fromEntries(entries.map((entry) => [entry.name, entry.contents.toString("hex")])),
      );
    } finally {
      rmSync(scratchDirectory, { recursive: true });
    }
  });

  it("is the same bytes for the same files", () => {
    expect(zipOf(entries).equals(zipOf(entries))).toBe(true);
  });
});
