// What a copied link says: the scene a start came from, how gravity is computed, four switches, the bodies and who they are.
// #start=v1/scene/solver/twin,asteroids,sizes,zone/bodies/names, and "none" where there is nothing to say. twin: 1 for one body moved, 2 for another law of gravity.
// A fifth number after the switches: days the Sun outside a map had been on its way and its planets had been turning, if any.
// A link never ends with a comma: programs for messages cut it off.
import { SOLVERS, solverOf } from "../physics/solvers/index.js";
import { LAW } from "../simulation/compare.js";
import { decodeBodies, encodeBodies, setObject } from "../simulation/edit.js";
import { comparable } from "../simulation/apart.js";
import { fits, rulesOf, twinFits } from "../simulation/rules.js";
import { RETIRED, SCENES } from "../simulation/scenes.js";

const PREFIX = "#start=v1/";
const NONE = "none";
const LONGEST = 32768; // characters; thirty bodies with separate sliders need about a sixth of it
const ASTEROIDS = ["0", "1", "5"]; // the choices of the page
const ADDED = /^added-[1-9]\d{0,5}$/;
const scenes = [...SCENES, ...RETIRED];
const sceneOf = (id) => scenes.find((scene) => scene.id === id);
const allFit = (bodies, rules) => bodies.every((body) => fits(body.object ?? {}, rules));

// Returns the link, or null for a start that would not open again.
export function writeStart(sceneId, { solver, many, sizes, zone }, { bodies, twin, clockBefore = 0 }) {
  const scene = sceneOf(sceneId);
  const rules = rulesOf(scene);
  const used = solverOf({ ...rules, solver }).id;
  const late = rules.turns && clockBefore ? [(clockBefore * rules.daysPerUnit).toFixed(3)] : [];
  const link = PREFIX + [
    scene?.id ?? NONE, used, [twin === LAW ? 2 : Number(Boolean(twin)), many, Number(Boolean(sizes)), Number(Boolean(zone)), ...late].join(","),
    encodeBodies(bodies) || NONE, bodies.map((body) => body.id).join(",") || NONE
  ].join("/");
  return readStart(link) ? link : null;
}

// Gives the bodies back their identity, by which a scene knows whom it watches and who gives gas to whom.
// Names come from the scene or the catalogue, never from the link.
function named(bodies, ids, scene) {
  if (ids.length !== bodies.length || new Set(ids).size !== ids.length) return null;
  const known = ids.map((id) => (ADDED.test(id) ? { id } : scene?.bodies.find((body) => body.id === id)));
  if (known.includes(undefined)) return null;
  return bodies.map((body, i) => {
    const { id, name = body.name, role = body.role } = known[i];
    const own = { ...body, id, name, role };
    return own.object ? setObject([own], id, own.object)[0] : own;
  });
}

function readNew(text) {
  const [sceneId, solver, switches = "", list, ...tail] = text.slice(PREFIX.length).split("/");
  const names = tail.join("/"); // 3I/ATLAS has the sign in its name
  const scene = sceneOf(sceneId);
  const rules = rulesOf(scene);
  const [twin, many, sizes, zone, late = "0", ...rest] = switches.split(",");
  if ((!scene && sceneId !== NONE) || rules.still || rules.nebula) return null;
  if (!SOLVERS.some(({ id }) => id === solver) || solverOf({ ...rules, solver }).id !== solver) return null;
  if (switches.split(",").length > (rules.turns ? 5 : 4) || !/^\d{1,7}(\.\d{1,3})?$/.test(late)) return null;
  if (rest.length || !ASTEROIDS.includes(many) || !["0", "1", "2"].includes(twin) || ![sizes, zone].every((value) => value === "0" || value === "1")) return null;
  if ((twin === "1" && !twinFits(rules)) || (twin === "2" && !comparable({ ...rules, solver }))) return null;
  const rows = list === NONE ? [] : decodeBodies(list ?? "");
  const bodies = rows && named(rows, names === NONE ? [] : names.split(","), scene);
  if (!bodies || !allFit(bodies, rules)) return null;
  return { scene, bodies, solver, twin: twin === "2" ? LAW : twin === "1", many: Number(many), sizes: sizes === "1", zone: zone === "1", clockBefore: rules.turns ? Number(late) / rules.daysPerUnit : 0 };
}

// Links up to version 3.0.1 name no solver and no switches: #start=, #twin= or a scene, and the bodies.
function readOld(text) {
  const match = /^#([a-z0-9-]+)=(.+)$/.exec(text);
  if (!match) return null;
  const id = match[1] === "waves" ? "merger" : match[1];
  const scene = scenes.find((item) => item.id === id && rulesOf(item).rules);
  const bodies = scene || ["start", "twin"].includes(id) ? decodeBodies(match[2]) : null;
  if (!bodies || !allFit(bodies, rulesOf(scene))) return null;
  return { scene, bodies, twin: id === "twin", sizes: Boolean(scene?.sizes), zone: Boolean(scene?.zone), old: true };
}

// A link is untrusted input: anything malformed is refused as a whole.
export function readStart(hash) {
  if (hash.length > LONGEST) return null;
  try {
    const text = decodeURIComponent(hash);
    return text.startsWith(PREFIX) ? readNew(text) : readOld(text);
  } catch {
    return null; // a malformed escape
  }
}
