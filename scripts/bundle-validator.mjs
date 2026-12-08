import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const source = new URL("../validator/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("manifest.json", source), "utf8"));
const wasm = await readFile(new URL("cheqi-receipt-validator.wasm", source));
if (manifest.abiVersion !== 1 || manifest.sourceDirty !== false ||
    createHash("sha256").update(wasm).digest("hex") !== manifest.sha256) {
  throw new Error("Receipt validator checksum, ABI or provenance mismatch");
}

// An ordinary ES module works offline in Node and with browser bundlers,
// without a WASM loader or a filesystem API in the consuming application.
await writeFile(new URL("../dist/validation/bundle.js", import.meta.url),
  `export default "${wasm.toString("base64")}";\n`);
