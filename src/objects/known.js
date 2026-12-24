import { GALAXIES } from "./galaxies.js";
import { SOLAR_SYSTEM } from "./solar-system.js";

// Pulsars of the scenes with a measured turn, see turning.js. Everything else about them is like any pulsar.
const PULSARS = {
  "crab-pulsar": { name: "Crab pulsar", kind: "pulsar" }, "psr-b1913": { name: "PSR B1913+16", kind: "pulsar" }, "psr-b1257": { name: "PSR B1257+12", kind: "pulsar" }
};
const KNOWN = { ...SOLAR_SYSTEM, ...PULSARS, ...GALAXIES };

// Who an object is, if it is a known one of the given kind. Works for untrusted input from links.
export const knownAs = (id, kind) => (Object.hasOwn(KNOWN, id) && (KNOWN[id].kind ?? "galaxy") === kind ? KNOWN[id] : null);
