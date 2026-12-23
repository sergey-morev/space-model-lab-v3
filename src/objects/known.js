import { GALAXIES } from "./galaxies.js";
import { SOLAR_SYSTEM } from "./solar-system.js";

const KNOWN = { ...SOLAR_SYSTEM, ...GALAXIES };

// Who an object is, if it is a known one of the given kind. Works for untrusted input from links.
export const knownAs = (id, kind) => (Object.hasOwn(KNOWN, id) && (KNOWN[id].kind ?? "galaxy") === kind ? KNOWN[id] : null);
