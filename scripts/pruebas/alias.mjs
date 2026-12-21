// Permite correr los módulos de src/lib con `node --experimental-strip-types`:
// resuelve el alias "@/..." a src/ y agrega la extensión .ts que Node exige.
import { register } from "node:module";
register("./alias-hooks.mjs", import.meta.url);
