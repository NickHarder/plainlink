/**
 * Writes a zip file, with nothing but Node's own zlib: the store package is a few text files and
 * icons, and a packaging tool for that brought hundreds of dependencies with it. Every entry has the same
 * fixed date, so the same files always make the same bytes.
 */
import { crc32, deflateRawSync } from "node:zlib";

/** One file to put in the zip: its path with forward slashes, and its bytes. */
export interface ZipEntry {
  readonly name: string;
  readonly contents: Buffer;
}

/** 1980-01-01, the first date the format can hold, in its packed form. */
const fixedDosDate = 0x0021;

/** The format's version that reads deflated entries, 2.0. */
const versionNeeded = 20;

/** The flag that says entry names are UTF-8. */
const utf8NamesFlag = 0x0800;

/** The number of the deflate method. */
const deflateMethod = 8;

/** The fields a local header and a central directory record share, in the format's order. */
function sharedFieldsOf(entry: ZipEntry, nameBytes: Buffer, deflated: Buffer): Buffer {
  const fields = Buffer.alloc(26);
  fields.writeUInt16LE(versionNeeded, 0);
  fields.writeUInt16LE(utf8NamesFlag, 2);
  fields.writeUInt16LE(deflateMethod, 4);
  fields.writeUInt16LE(0, 6);
  fields.writeUInt16LE(fixedDosDate, 8);
  fields.writeUInt32LE(crc32(entry.contents), 10);
  fields.writeUInt32LE(deflated.length, 14);
  fields.writeUInt32LE(entry.contents.length, 18);
  fields.writeUInt16LE(nameBytes.length, 22);
  fields.writeUInt16LE(0, 24);
  return fields;
}

/**
 * Make a zip.
 *
 * @param entries - The files, in the order to write them.
 * @returns The zip file's bytes.
 */
export function zipOf(entries: readonly ZipEntry[]): Buffer {
  const localParts: Buffer[] = [];
  const directoryParts: Buffer[] = [];
  let offsetInBytes = 0;
  for (const entry of entries) {
    const nameBytes = Buffer.from(entry.name, "utf8");
    const deflated = deflateRawSync(entry.contents, { level: 9 });
    const sharedFields = sharedFieldsOf(entry, nameBytes, deflated);
    const localEntry = Buffer.concat([
      Buffer.from("PK\u0003\u0004", "latin1"),
      sharedFields,
      nameBytes,
      deflated,
    ]);
    // After the shared fields: the comment's length, the disk, two attribute fields, the offset.
    const directoryFields = Buffer.alloc(14);
    directoryFields.writeUInt32LE(offsetInBytes, 10);
    directoryParts.push(
      Buffer.from("PK\u0001\u0002", "latin1"),
      Buffer.from([versionNeeded, 0]),
      sharedFields,
      directoryFields,
      nameBytes,
    );
    localParts.push(localEntry);
    offsetInBytes += localEntry.length;
  }
  const directory = Buffer.concat(directoryParts);
  const endRecord = Buffer.alloc(22);
  endRecord.write("PK\u0005\u0006", 0, "latin1");
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(directory.length, 12);
  endRecord.writeUInt32LE(offsetInBytes, 16);
  return Buffer.concat([...localParts, directory, endRecord]);
}
