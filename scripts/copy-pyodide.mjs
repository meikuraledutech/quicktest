// Copies the Pyodide runtime from node_modules into public/pyodide so the app
// runs Python fully offline (no CDN). Runs before `dev` and `build`.
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "pyodide");
const dest = join(root, "public", "pyodide");

const FILES = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];

const { version } = JSON.parse(readFileSync(join(src, "package.json"), "utf8"));
mkdirSync(dest, { recursive: true });

let copied = 0;
for (const file of FILES) {
  const from = join(src, file);
  const to = join(dest, file);
  const fresh = existsSync(to) && statSync(to).size === statSync(from).size && statSync(to).mtimeMs >= statSync(from).mtimeMs;
  if (!fresh) {
    copyFileSync(from, to);
    copied++;
  }
}
console.log(`pyodide ${version}: ${copied ? `copied ${copied} file(s)` : "up to date"} → public/pyodide`);
