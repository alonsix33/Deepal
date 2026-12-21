import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src");

export async function resolve(spec, ctx, next) {
  let file = null;
  if (spec.startsWith("@/")) file = path.join(SRC, spec.slice(2));
  else if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.includes("/src/")) {
    file = path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec);
  }
  if (file && !path.extname(file)) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) if (existsSync(file + ext)) return next(pathToFileURL(file + ext).href, ctx);
  }
  if (file) return next(pathToFileURL(file).href, ctx);
  return next(spec, ctx);
}
